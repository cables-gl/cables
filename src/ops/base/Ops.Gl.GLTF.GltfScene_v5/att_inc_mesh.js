let gltfMesh = class
{
    constructor(name, prim, gltf, finished)
    {
        this.POINTS = 0;
        this.LINES = 1;
        this.LINE_LOOP = 2;
        this.LINE_STRIP = 3;
        this.TRIANGLES = 4;
        this.TRIANGLE_STRIP = 5;
        this.TRIANGLE_FAN = 6;

        this.test = 0;
        this.name = name;
        this.submeshIndex = 0;
        this.material = prim.material;
        this.mesh = null;
        this.geom = new CGL.Geometry("gltf_" + this.name);
        this.geom.verticesIndices = [];
        this.bounds = null;
        this.primitive = 4;
        this.morphTargetsRenderMod = null;
        this.weights = prim.weights;
        this.hasMorphTargets = !!prim.targets;

        this.instanceMats = null;

        if (prim.hasOwnProperty("mode")) this.primitive = prim.mode;

        if (prim.hasOwnProperty("indices")) this.geom.verticesIndices = gltf.accBuffers[prim.indices];

        gltf.loadingMeshes = gltf.loadingMeshes || 0;
        gltf.loadingMeshes++;

        if (gltf.useDraco && prim.extensions && prim.extensions.KHR_draco_mesh_compression)
        {
            const view = gltf.chunks[0].data.bufferViews[prim.extensions.KHR_draco_mesh_compression.bufferView];
            const num = view.byteLength;
            const dataBuff = new Int8Array(num);
            let accPos = (view.byteOffset || 0); // + (acc.byteOffset || 0);
            for (let j = 0; j < num; j++)
            {
                dataBuff[j] = gltf.chunks[1].dataView.getInt8(accPos, le);
                accPos++;
            }

            const dracoDecoder = window.DracoDecoder;

            dracoDecoder.decodeGeometry(dataBuff.buffer, (geometry) =>
            {
                const geom = new CGL.Geometry("draco mesh " + name);

                // console.log(geometry);
                for (let i = 0; i < geometry.attributes.length; i++)
                {
                    const attr = geometry.attributes[i];

                    if (attr.name === "position") geom.vertices = attr.array;
                    else if (attr.name === "normal") geom.vertexNormals = attr.array;
                    else if (attr.name === "uv") geom.texCoords = attr.array;
                    else if (attr.name === "uv1") geom.setAttribute("attrTexCoord1", Array.from(attr.array), 2);
                    else if (attr.name === "uv2") geom.setAttribute("attrTexCoord2", Array.from(attr.array), 2);
                    else if (attr.name === "uv3") geom.setAttribute("attrTexCoord3", Array.from(attr.array), 2);
                    else if (attr.name === "uv4") geom.setAttribute("attrTexCoord4", Array.from(attr.array), 2);
                    else if (attr.name === "color") geom.vertexColors = this.calcVertexColors(attr.array);
                    else if (attr.name === "joints") geom.setAttribute("attrJoints", Array.from(attr.array), 4);
                    else if (attr.name === "weights")
                    {
                        const arr4 = new Float32Array(attr.array.length / attr.itemSize * 4);

                        for (let k = 0; k < attr.array.length / attr.itemSize; k++)
                        {
                            arr4[k * 4] = arr4[k * 4 + 1] = arr4[k * 4 + 2] = arr4[k * 4 + 3] = 0;
                            for (let j = 0; j < attr.itemSize; j++)
                                arr4[k * 4 + j] = attr.array[k * attr.itemSize + j];
                        }
                        geom.setAttribute("attrWeights", arr4, 4);
                    }
                    else console.log("unknown draco attrib", attr);
                }

                geometry.attributes = null;
                geom.verticesIndices = geometry.index.array;

                this.setGeom(geom);

                this.mesh = null;
                gltf.loadingMeshes--;
                gltf.timing.push(["draco decode", Math.round((performance.now() - gltf.startTime))]);

                if (finished) finished(this);
            }, (error) => { op.logError(error); });
        }
        else
        {
            gltf.loadingMeshes--;
            this.fillGeomAttribs(gltf, this.geom, prim.attributes);

            if (prim.targets)
            {
                for (let j = 0; j < prim.targets.length; j++)
                {
                    const tgeom = new CGL.Geometry("gltf_target_" + j);

                    this.fillGeomAttribs(gltf, tgeom, prim.targets[j], false);

                    if (tgeom.vertices.length > 1)
                    {
                        this.geom.morphTargets.push(tgeom);
                    }
                    else
                    {
                        const gg = this.geom.copy();
                        this.geom.morphTargets.push(gg);

                        for (let i = 0; i < gg.vertices.length; i++)
                            gg.vertices[i] = 0;

                    }

                }
            }
            if (finished) finished(this);
        }
    }

    _linearToSrgb(x)
    {
        if (x <= 0)
            return 0;
        else if (x >= 1)
            return 1;
        else if (x < 0.0031308)
            return x * 12.92;
        else
            return x ** (1 / 2.2) * 1.055 - 0.055;
    }

    calcVertexColors(arr, type)
    {
        let vertexColors = null;
        if (arr instanceof Float32Array)
        {
            let div = false;
            for (let i = 0; i < arr.length; i++)
            {
                if (arr[i] > 1)
                {
                    div = true;
                    continue;
                }
            }

            if (div)
                for (let i = 0; i < arr.length; i++) arr[i] /= 65535;

            vertexColors = arr;
        }

        else if (arr instanceof Uint16Array)
        {
            const fb = new Float32Array(arr.length);
            for (let i = 0; i < arr.length; i++) fb[i] = arr[i] / 65535;

            vertexColors = fb;
        }

        else if (arr instanceof Uint8Array)
        {
            const fb = new Float32Array(arr.length);
            for (let i = 0; i < arr.length; i++) fb[i] = arr[i] / 255;

            vertexColors = fb;
        }
        else vertexColors = arr;

        for (let i = 0; i < vertexColors.length; i++)
        {
            vertexColors[i] = this._linearToSrgb(vertexColors[i]);
        }

        if (arr.cblStride == 3)
        {
            const nc = new Float32Array(vertexColors.length / 3 * 4);
            for (let i = 0; i < vertexColors.length / 3; i++)
            {
                nc[i * 4 + 0] = vertexColors[i * 3 + 0];
                nc[i * 4 + 1] = vertexColors[i * 3 + 1];
                nc[i * 4 + 2] = vertexColors[i * 3 + 2];
                nc[i * 4 + 3] = 1;
            }
            vertexColors = nc;
        }

        return vertexColors;
    }

    fillGeomAttribs(gltf, tgeom, attribs, setGeom)
    {
        if (attribs.hasOwnProperty("POSITION")) tgeom.vertices = gltf.accBuffers[attribs.POSITION];
        if (attribs.hasOwnProperty("NORMAL")) tgeom.vertexNormals = gltf.accBuffers[attribs.NORMAL];
        if (attribs.hasOwnProperty("TANGENT")) tgeom.tangents = gltf.accBuffers[attribs.TANGENT];
        // if ((tgeom.tangents.length / 3) % 1 != 0)
        //     console.log("tangents shit");

        // console.log("iiii ", tgeom.vertexNormals.length, tgeom.vertices.length);
        // // console.log(gltf.accBuffers[attribs.COLOR_0])
        // console.log(gltf);

        if (attribs.hasOwnProperty("COLOR_0")) tgeom.vertexColors = this.calcVertexColors(gltf.accBuffers[attribs.COLOR_0], gltf.accBuffers[attribs.COLOR_0].type || 4);
        if (attribs.hasOwnProperty("COLOR_1")) tgeom.setAttribute("attrVertColor1", this.calcVertexColors(gltf.accBuffers[attribs.COLOR_1]), gltf.accBuffers[attribs.COLOR_1].type || 4);
        if (attribs.hasOwnProperty("COLOR_2")) tgeom.setAttribute("attrVertColor2", this.calcVertexColors(gltf.accBuffers[attribs.COLOR_2]), gltf.accBuffers[attribs.COLOR_2].type || 4);
        if (attribs.hasOwnProperty("COLOR_3")) tgeom.setAttribute("attrVertColor3", this.calcVertexColors(gltf.accBuffers[attribs.COLOR_3]), gltf.accBuffers[attribs.COLOR_3].type || 4);
        if (attribs.hasOwnProperty("COLOR_4")) tgeom.setAttribute("attrVertColor4", this.calcVertexColors(gltf.accBuffers[attribs.COLOR_4]), gltf.accBuffers[attribs.COLOR_4].type || 4);

        if (attribs.hasOwnProperty("TEXCOORD_0")) tgeom.texCoords = gltf.accBuffers[attribs.TEXCOORD_0];
        if (attribs.hasOwnProperty("_TEXCOORD_0")) tgeom.texCoords = gltf.accBuffers[attribs._TEXCOORD_0];
        if (attribs.hasOwnProperty("TEXCOORD_1")) tgeom.setAttribute("attrTexCoord1", gltf.accBuffers[attribs.TEXCOORD_1], 2);
        if (attribs.hasOwnProperty("TEXCOORD_2")) tgeom.setAttribute("attrTexCoord2", gltf.accBuffers[attribs.TEXCOORD_2], 2);
        if (attribs.hasOwnProperty("TEXCOORD_3")) tgeom.setAttribute("attrTexCoord3", gltf.accBuffers[attribs.TEXCOORD_3], 2);
        if (attribs.hasOwnProperty("TEXCOORD_4")) tgeom.setAttribute("attrTexCoord4", gltf.accBuffers[attribs.TEXCOORD_4], 2);

        if (attribs.hasOwnProperty("WEIGHTS_0"))
        {
            tgeom.setAttribute("attrWeights", gltf.accBuffers[attribs.WEIGHTS_0], 4);
        }
        if (attribs.hasOwnProperty("JOINTS_0"))
        {
            if (!gltf.accBuffers[attribs.JOINTS_0]) console.log("no !gltf.accBuffers[attribs.JOINTS_0]");
            tgeom.setAttribute("attrJoints", gltf.accBuffers[attribs.JOINTS_0], 4);
        }

        if (attribs.hasOwnProperty("POSITION")) gltf.accBuffersDelete.push(attribs.POSITION);
        if (attribs.hasOwnProperty("NORMAL")) gltf.accBuffersDelete.push(attribs.NORMAL);
        if (attribs.hasOwnProperty("TEXCOORD_0")) gltf.accBuffersDelete.push(attribs.TEXCOORD_0);
        if (attribs.hasOwnProperty("TANGENT")) gltf.accBuffersDelete.push(attribs.TANGENT);
        if (attribs.hasOwnProperty("COLOR_0")) gltf.accBuffersDelete.push(attribs.COLOR_0);
        if (attribs.hasOwnProperty("COLOR_0")) gltf.accBuffersDelete.push(attribs.COLOR_0);
        if (attribs.hasOwnProperty("COLOR_1")) gltf.accBuffersDelete.push(attribs.COLOR_1);
        if (attribs.hasOwnProperty("COLOR_2")) gltf.accBuffersDelete.push(attribs.COLOR_2);
        if (attribs.hasOwnProperty("COLOR_3")) gltf.accBuffersDelete.push(attribs.COLOR_3);

        if (attribs.hasOwnProperty("TEXCOORD_1")) gltf.accBuffersDelete.push(attribs.TEXCOORD_1);
        if (attribs.hasOwnProperty("TEXCOORD_2")) gltf.accBuffersDelete.push(attribs.TEXCOORD_2);
        if (attribs.hasOwnProperty("TEXCOORD_3")) gltf.accBuffersDelete.push(attribs.TEXCOORD_3);
        if (attribs.hasOwnProperty("TEXCOORD_4")) gltf.accBuffersDelete.push(attribs.TEXCOORD_4);

        if (setGeom !== false)
            if (tgeom && tgeom.verticesIndices) this.setGeom(tgeom);
    }

    geomMikkt(geom)
    {
        return geom;

        if (geom.texCoords.length == 0)
        {
            geom.texCoords = new Float32Array(geom.vertexNormals.length / 3 * 2);
            for (let i = 0; i < geom.vertexNormals.length; i += 3)
            {
                geom.texCoords[i / 3 * 2] = geom.vertexNormals[i + 0];
                geom.texCoords[i / 3 * 2 + 1] = geom.vertexNormals[i + 1];
            }
        }

        const geo = geom.copy();

        geo.name = geom.name;
        geo.unIndex(false, true);
        if (!this.hasMorphTargets)
        {
            if (window.MIKKTSPACE &&
                geo.vertices &&
                geo.vertexNormals &&
                geo.texCoords &&
                (geo.vertices.length / 3) == (geo.vertexNormals.length / 3) &&
                (geo.vertices.length / 3) == (geo.texCoords.length / 2) // &&
            )
            {
                try
                {

                    console.log("mikkt", geom.tangents.lenth);
                    const a = MIKKTSPACE.generateTangents(geo.vertices, geo.vertexNormals, geo.texCoords);
                    for (let i = 0; i < a.length; i += 4) a[i + 3] *= -1;
                    geo.tangents = a;
                    // console.log("text",geo.tangents);
                }
                catch (e) { console.log("mikkt error", e); }

                return geo;
            }
            else
            {
                console.log("not all attribs for tang calc", this.name);

                if (!geo.vertices) console.log("no verts");
                if (!geo.vertexNormals) console.log("no vertNorms");
                if (!geo.texCoords) console.log("no texcoords");
                if ((geo.vertices.length / 3) != (geo.vertexNormals.length / 3)) console.log("wrong length");
                if ((geo.vertices.length / 3) != (geo.texCoords.length / 2)) console.log("wrong texcoord length");
            }
        }
        else console.log("has targets...");

        return geom;

    }

    setGeom(geom)
    {
        geom.vertexNormals = geom.vertexNormals || [];

        if (inNormFormat.get() == "X-ZY")
        {
            for (let i = 0; i < geom.vertexNormals.length; i += 3)
            {
                let t = geom.vertexNormals[i + 2];
                geom.vertexNormals[i + 2] = geom.vertexNormals[i + 1];
                geom.vertexNormals[i + 1] = -t;
            }
        }

        if (inVertFormat.get() == "XZ-Y")
        {
            for (let i = 0; i < geom.vertices.length; i += 3)
            {
                let t = geom.vertices[i + 2];
                geom.vertices[i + 2] = -geom.vertices[i + 1];
                geom.vertices[i + 1] = t;
            }
        }
        try
        {

            if (this.primitive == this.TRIANGLES)
            {
                if (!window.MIKKTSPACE) console.log("GLTF mikktspace not loaded");

                if (inCalcNormals.get() == "Force Smooth" || inCalcNormals.get() == false) geom.calculateNormals();
                else if (!geom.vertexNormals.length && inCalcNormals.get() == "Auto") geom.calculateNormals({ "smooth": false });
                else if (inCalcNormals.get() == "Mikkt" && (!geom.tangents.length))
                {
                    geom = this.geomMikkt(geom);
                }

                if ((!geom.biTangents || geom.biTangents.length == 0) && geom.tangents)
                {
                    const bitan = vec3.create();
                    const tan = vec3.create();

                    const tangents = geom.tangents;
                    const normals = geom.vertexNormals;
                    const newTangents = new Float32Array(tangents.length / 4 * 3);
                    const biTangents = new Float32Array(tangents.length / 4 * 3);
                    geom.tangents = newTangents;
                    geom.biTangents = biTangents;

                    // geom getters search the attribute list on every access, too slow inside the per vertex loop
                    for (let i = 0; i < tangents.length; i += 4)
                    {
                        const idx = i / 4 * 3;
                        const norm = [normals[idx], normals[idx + 1], normals[idx + 2]];

                        vec3.set(tan, tangents[i], tangents[i + 1], tangents[i + 2]);
                        vec3.cross(bitan, norm, tan);

                        // exporters write tangents parallel to the normal for faces with collapsed uvs (palette textures), the zero bitangent becomes NaN in the shader
                        if (vec3.length(bitan) < 0.0001)
                        {
                            vec3.cross(tan, norm, Math.abs(norm[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
                            vec3.normalize(tan, tan);
                            vec3.cross(bitan, norm, tan);
                        }

                        vec3.div(bitan, bitan, [tangents[i + 3], tangents[i + 3], tangents[i + 3]]);
                        vec3.normalize(bitan, bitan);

                        biTangents[idx + 0] = bitan[0];
                        biTangents[idx + 1] = bitan[1];
                        biTangents[idx + 2] = bitan[2];

                        newTangents[idx + 0] = tan[0];
                        newTangents[idx + 1] = tan[1];
                        newTangents[idx + 2] = tan[2];
                    }
                }

                if (geom.tangents.length === 0 && inCalcNormals.get() != "Never")
                {
                    geom.calcTangentsBitangents();
                }
            }
            else
            {
                //    console.warn("GLTF unknown primitive", this.primitive);
            }
        }
        catch (e)
        {
            console.error("e", e);
        }

        this.geom = geom;

        this.bounds = geom.getBounds();
    }

    render(cgl, ignoreMaterial, skinRenderer, _time, instancer)
    {
        if (!this.mesh && this.geom && this.geom.verticesIndices)
        {
            let g = this.geom;
            if (this.geom.vertices.length / 3 > 64000 && this.geom.verticesIndices.length > 0)
            {
                g = this.geom.copy();
                g.unIndex(false, true);
            }

            let glprim;

            if (cgl.gl)
            {
                if (this.primitive == this.TRIANGLES) glprim = cgl.gl.TRIANGLES;
                else if (this.primitive == this.LINES) glprim = cgl.gl.LINES;
                else if (this.primitive == this.LINE_STRIP) glprim = cgl.gl.LINE_STRIP;
                else if (this.primitive == this.POINTS) glprim = cgl.gl.POINTS;
                else
                {
                    op.logWarn("unknown primitive type", this);
                }
            }

            this.mesh = op.patch.cg.createMesh(g, { "glPrimitive": glprim, "opId": op.id });

            if (freeMem.get() == "All")
            {
                this.mesh.disposeGeom();
                this.geom = null;
            }
        }

        if (this.mesh)
        {
            // update morphTargets
            if (this.geom && this.geom.morphTargets.length && !this.morphTargetsRenderMod)
            {
                this.mesh.addVertexNumbers = true;
                this.morphTargetsRenderMod = new GltfTargetsRenderer(this);
            }

            // if (this.geom && this.geom.morphTargets.length && !this.morphTargetsRenderMod)
            // {
            //     this.mesh.addVertexNumbers = true;
            //     this.morphTargetsRenderMod = new GltfTargetsRenderer(this);
            // }

            let useMat = !ignoreMaterial && this.material != -1 && gltf.shaders[this.material];
            if (skinRenderer) useMat = false;

            if (useMat) cgl.pushShader(gltf.shaders[this.material]);

            if (this.morphTargetsRenderMod) this.morphTargetsRenderMod.renderStart(cgl, 0);
            if (instancer) instancer.renderStart(cgl, this.mesh);
            else GltfInstancer.reset(this.mesh);

            if (inUseMatProps.get() && !gltf.shaders[this.material]) gltf.materials[this.material]?.bind(cgl, cgl.getShader());
            if (this.mesh) this.mesh.render(cgl.getShader(), ignoreMaterial);
            if (inUseMatProps.get() && !gltf.shaders[this.material]) gltf.materials[this.material]?.unbind(cgl, cgl.getShader());

            if (instancer) instancer.renderFinish(cgl);
            if (this.morphTargetsRenderMod) this.morphTargetsRenderMod.renderFinish(cgl);

            if (useMat) cgl.popShader();
        }
        else
        {
            console.log("no mesh......");
        }
    }

    dispose()
    {

        this.geom = null;
        if (this.mesh) this.mesh.dispose();
    }

    disposeGeometries()
    {
        // this.geom = null;
        // this.mesh.geom
    }
};
