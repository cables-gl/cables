const le = true; // little endian

const Gltf = class
{
    constructor()
    {
        this.json = {};
        this.accBuffers = [];
        this.meshes = [];
        this.nodes = [];
        this.shaders = [];
        this.timing = [];
        this.cams = [];
        this.textures = [];
        this.materials = [];
        this.startTime = performance.now();
        this.bounds = new CABLES.CG.BoundingBox();
        this.loaded = Date.now();
        this.accBuffersDelete = [];
    }

    getNode(n)
    {
        for (let i = 0; i < this.nodes.length; i++)
        {
            if (this.nodes[i].name == n) return this.nodes[i];
        }
    }

    getNodes(n)
    {
        const arr = [];
        for (let i = 0; i < this.nodes.length; i++)
        {
            if (this.nodes[i].name == n) arr.push(this.nodes[i]);
        }
        return arr;
    }

    unHideAll()
    {
        for (let i = 0; i < this.nodes.length; i++)
        {
            this.nodes[i].unHide();
        }
    }

    setNodeVisibility(n, visible)
    {
        n.hidden = !visible;
        data.hiddenNodes = data.hiddenNodes || {};

        if (n)
            if (n.hidden) data.hiddenNodes[n.name] = true;
            else delete data.hiddenNodes[n.name];

        saveData();
    }

    toggleNodeVisibility(name)
    {
        const n = gltf.getNode(name);
        n.hidden = !n.hidden;
        data.hiddenNodes = data.hiddenNodes || {};

        if (n)
            if (n.hidden) data.hiddenNodes[name] = true;
            else delete data.hiddenNodes[name];

        saveData();
    }

    dispose()
    {
        for (let i = 0; i < this.meshes.length; i++)
            if (this.meshes[i]) this.meshes[i].dispose();

        for (let i = 0; i < this.textures.length; i++)
            if (this.textures[i]) this.textures[i].dispose();
    }
};

function Utf8ArrayToStr(array)
{
    if (window.TextDecoder) return new TextDecoder("utf-8").decode(array);

    let out, i, len, c;
    let char2, char3;

    out = "";
    len = array.length;
    i = 0;
    while (i < len)
    {
        c = array[i++];
        switch (c >> 4)
        {
        case 0:
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
        case 6:
        case 7:
            // 0xxxxxxx
            out += String.fromCharCode(c);
            break;
        case 12:
        case 13:
            // 110x xxxx   10xx xxxx
            char2 = array[i++];
            out += String.fromCharCode(((c & 0x1F) << 6) | (char2 & 0x3F));
            break;
        case 14:
            // 1110 xxxx  10xx xxxx  10xx xxxx
            char2 = array[i++];
            char3 = array[i++];
            out += String.fromCharCode(((c & 0x0F) << 12) |
                ((char2 & 0x3F) << 6) |
                ((char3 & 0x3F) << 0));
            break;
        }
    }

    return out;
}

function readChunk(dv, bArr, arrayBuffer, offset)
{
    const chunk = {};

    if (offset >= dv.byteLength)
    {
        // op.log("could not read chunk...");
        return;
    }
    chunk.size = dv.getUint32(offset + 0, le);

    // chunk.type = new TextDecoder("utf-8").decode(bArr.subarray(offset+4, offset+4+4));
    chunk.type = Utf8ArrayToStr(bArr.subarray(offset + 4, offset + 4 + 4));

    if (chunk.type == "BIN\0")
    {
        // console.log(chunk.size,arrayBuffer.length,offset);
        // try
        // {
        chunk.dataView = new DataView(arrayBuffer, offset + 8, chunk.size);
        // }
        // catch(e)
        // {
        //     chunk.dataView = null;
        //     console.log(e);
        // }
    }
    else
    if (chunk.type == "JSON")
    {
        const json = Utf8ArrayToStr(bArr.subarray(offset + 8, offset + 8 + chunk.size));

        try
        {
            const obj = JSON.parse(json);
            chunk.data = obj;
            outGenerator.set(obj.asset.generator);
        }
        catch (e) {}
    }
    else
    {
        op.warn("unknown type", chunk.type);
    }

    return chunk;
}

const COMPONENT_ARRAYS = { "5120": Int8Array, "5121": Uint8Array, "5122": Int16Array, "5123": Uint16Array, "5125": Uint32Array, "5126": Float32Array };

const NORMALIZED_MAX = { "5120": 127, "5121": 255, "5122": 32767, "5123": 65535 };

function readPackedArray(dataView, view, byteOffset, componentType, num)
{
    const ArrayType = COMPONENT_ARRAYS[componentType];
    const start = dataView.byteOffset + (view.byteOffset || 0) + (byteOffset || 0);

    // slice, because typed arrays can not start at unaligned offsets
    return new ArrayType(dataView.buffer.slice(start, start + num * ArrayType.BYTES_PER_ELEMENT));
}

function applySparseValues(dataView, views, acc, dataBuff, numComps)
{
    const sparse = acc.sparse;
    const indices = readPackedArray(dataView, views[sparse.indices.bufferView], sparse.indices.byteOffset, sparse.indices.componentType, sparse.count);
    const values = readPackedArray(dataView, views[sparse.values.bufferView], sparse.values.byteOffset, acc.componentType, sparse.count * numComps);

    for (let i = 0; i < sparse.count; i++)
        for (let j = 0; j < numComps; j++)
            dataBuff[indices[i] * numComps + j] = values[i * numComps + j];
}

function loadAnims(gltf)
{
    const uniqueAnimNames = {};
    gltf.anims = {};
    maxTimeDict = {};

    for (let i = 0; i < gltf.json.animations.length; i++)
    {
        const an = gltf.json.animations[i];

        an.name = an.name || "unknown anim " + i;
        const animArr = [];
        gltf.anims = animArr;

        for (let ia = 0; ia < an.channels.length; ia++)
        {
            const chan = an.channels[ia];

            const node = gltf.nodes[chan.target.node];
            // target.node is optional in the spec, e.g. KHR_animation_pointer channels
            if (!node) continue;
            const sampler = an.samplers[chan.sampler];

            const acc = gltf.json.accessors[sampler.input];
            let bufferIn = gltf.accBuffers[sampler.input];
            const accOut = gltf.json.accessors[sampler.output];
            let bufferOut = gltf.accBuffers[sampler.output];

            gltf.accBuffersDelete.push(sampler.output, sampler.input);

            if (!bufferIn || !bufferOut)
            {
                // console.log("DRACO INcorrect sampler", sampler, acc);
                const views = gltf.chunks[0].data.bufferViews;

                bufferIn = gltf.accBuffers[views[acc.bufferView].buffer];
                bufferOut = gltf.accBuffers[views[accOut.bufferView].buffer];

                // console.log("DRACO", bufferOut);
                // console.log("vie", views[acc.bufferView], bufferOut, bufferOut);
                // const accessors = gltf.chunks[0].data.accessors;
                // console.log(accessors);
            }
            else
            {
                // console.log("NORMAL", bufferOut);
            }

            if (bufferIn && bufferOut)
            {
                // console.log("correct sampler", accOut.type, acc.type);
                let numComps = 1;
                if (accOut.type === "VEC2") numComps = 2;
                else if (accOut.type === "VEC3") numComps = 3;
                else if (accOut.type === "VEC4") numComps = 4;
                else if (accOut.type === "SCALAR")
                {
                    // morph weights: one value per morph target for every key
                    numComps = bufferOut.length / bufferIn.length;

                    if (sampler.interpolation === "CUBICSPLINE") numComps /= 3;
                }
                else op.log("[] UNKNOWN accOut.type", accOut.type);

                const anims = [];

                uniqueAnimNames[an.name] = true;

                for (let k = 0; k < numComps; k++)
                {
                    const newAnim = new CABLES.Anim();
                    newAnim.name = chan.target.path + " " + k;

                    newAnim.batchMode = true;
                    anims.push(newAnim);
                }

                if (!sampler.interpolation || sampler.interpolation === "LINEAR") {}
                else if (sampler.interpolation === "STEP")
                    for (let k = 0; k < numComps; k++) anims[k].defaultEasing = CABLES.Anim.EASING_ABSOLUTE;
                else if (sampler.interpolation === "CUBICSPLINE")
                    for (let k = 0; k < numComps; k++) anims[k].defaultEasing = CABLES.Anim.EASING_CUBICSPLINE;
                else op.warn("unknown interpolation", sampler.interpolation);

                const firstValueIdx = sampler.interpolation === "CUBICSPLINE" ? numComps : 0;
                if (bufferIn[0] !== 0.0)
                    for (let k = 0; k < numComps; k++)
                        anims[k].setValue(0, bufferOut[firstValueIdx + k]).setEasing(CABLES.Anim.EASING_ABSOLUTE);

                for (let j = 0; j < bufferIn.length; j++)
                {
                    maxTimeDict[an.name] = Math.max(bufferIn[j], maxTimeDict[an.name] || 0);

                    for (let k = 0; k < numComps; k++)
                    {
                        if (anims[k].defaultEasing === CABLES.Anim.EASING_CUBICSPLINE)
                        {
                            const idx = ((j * numComps) * 3 + k);

                            const key = anims[k].setValue(bufferIn[j], bufferOut[idx + numComps]);
                            const tangentIn = bufferOut[idx];
                            const tangentOut = bufferOut[idx + (numComps * 2)];

                            // gltf tangents are change per second, core keys use bezier handles relative to the key
                            const handleIn = j > 0 ? (bufferIn[j] - bufferIn[j - 1]) / 3 : 0;
                            const handleOut = j < bufferIn.length - 1 ? (bufferIn[j + 1] - bufferIn[j]) / 3 : 0;
                            key.bezCp1 = [-handleIn, -handleIn * tangentIn];
                            key.bezCp2 = [handleOut, handleOut * tangentOut];
                        }
                        else
                        {
                            anims[k].setValue(bufferIn[j], bufferOut[j * numComps + k]);
                        }
                    }
                }
                for (let k = 0; k < numComps; k++) anims[k].batchMode = false;
                animArr.push(...anims);
                node.setAnim(chan.target.path, an.name, anims);
            }
            else
            {
                op.warn("loadAmins bufferIn undefined ", bufferIn === undefined);
                op.warn("loadAmins bufferOut undefined ", bufferOut === undefined);
                op.warn("loadAmins ", an.name, sampler, accOut);
                op.warn("loadAmins num accBuffers", gltf.accBuffers.length);
                op.warn("loadAmins num accessors", gltf.json.accessors.length);
            }
        }
    }

    gltf.uniqueAnimNames = uniqueAnimNames;

    outAnims.setRef(Object.keys(uniqueAnimNames));
}

function loadCams(gltf)
{
    if (!gltf || !gltf.json.cameras) return;

    gltf.cameras = gltf.cameras || [];

    for (let i = 0; i < gltf.nodes.length; i++)
    {
        if (gltf.nodes[i].hasOwnProperty("camera"))
        {
            const cam = new gltfCamera(gltf, gltf.nodes[i]);
            gltf.cameras.push(cam);
        }
    }
}

function loadAfterDraco()
{
    if (!window.DracoDecoder) setTimeout(loadAfterDraco, 100);
    else reloadSoon();
}

function loadAfterKtx()
{
    if (!CABLES.ktx) setTimeout(loadAfterKtx, 100);
    else reloadSoon();
}

function parseGltf(arrayBuffer)
{
    const CHUNK_HEADER_SIZE = 8;

    let j = 0,
        i = 0;

    const gltf = new Gltf();
    gltf.timing.push(["Start parsing", Math.round((performance.now() - gltf.startTime))]);

    if (!arrayBuffer) return;
    const byteArray = new Uint8Array(arrayBuffer);
    let pos = 0;

    // var string = new TextDecoder("utf-8").decode(byteArray.subarray(pos, 4));
    const string = Utf8ArrayToStr(byteArray.subarray(pos, 4));
    pos += 4;
    if (string != "glTF") return;

    gltf.timing.push(["dataview", Math.round((performance.now() - gltf.startTime))]);

    const dv = new DataView(arrayBuffer);
    const version = dv.getUint32(pos, le);
    pos += 4;
    const size = dv.getUint32(pos, le);
    pos += 4;

    outVersion.set(version);

    const chunks = [];
    gltf.chunks = chunks;

    chunks.push(readChunk(dv, byteArray, arrayBuffer, pos));
    pos += chunks[0].size + CHUNK_HEADER_SIZE;
    gltf.json = chunks[0].data;

    gltf.cables = {
        "fileUrl": inFile.get(),
        "shortFileName": CABLES.basename(inFile.get())
    };

    outJson.setRef(gltf.json);
    outExtensions.setRef(gltf.json.extensionsUsed || []);

    let ch = readChunk(dv, byteArray, arrayBuffer, pos);
    while (ch)
    {
        chunks.push(ch);
        pos += ch.size + CHUNK_HEADER_SIZE;
        ch = readChunk(dv, byteArray, arrayBuffer, pos);
    }

    gltf.chunks = chunks;

    const views = chunks[0].data.bufferViews;
    const accessors = chunks[0].data.accessors;

    gltf.timing.push(["Parse buffers", Math.round((performance.now() - gltf.startTime))]);

    if (gltf.json.extensionsUsed && gltf.json.extensionsUsed.indexOf("KHR_draco_mesh_compression") > -1)
    {
        if (!window.DracoDecoder)
        {
            op.setUiError("gltfdraco", "GLTF draco compression lib not found / add draco op to your patch!");

            loadAfterDraco();
            return gltf;
        }
        else
        {
            gltf.useDraco = true;
        }
    }

    if (gltf.json.extensionsUsed && gltf.json.extensionsUsed.indexOf("KHR_texture_basisu") > -1)
    {
        if (!CABLES.ktx)
        {
            op.setUiError("gltfktx", "GLTF ktx compression lib not found / add ktxCompression op to your patch!", 1);

            loadAfterKtx();
            return gltf;
        }
        else
        {
            gltf.useKtx = true;
        }
    }

    op.setUiError("gltfdraco", null);
    op.setUiError("gltfktx", null);

    if (views)
    {
        for (i = 0; i < accessors.length; i++)
        {
            const acc = accessors[i];
            const view = views[acc.bufferView];
            let numComps = 0;
            if (acc.type == "SCALAR") numComps = 1;
            else if (acc.type == "VEC2") numComps = 2;
            else if (acc.type == "VEC3") numComps = 3;
            else if (acc.type == "VEC4") numComps = 4;
            else if (acc.type == "MAT4") numComps = 16;
            else console.error("unknown accessor type", acc.type);

            //   const decoder = new decoderModule.Decoder();
            //   const decodedGeometry = decodeDracoData(data, decoder);
            //   // Encode mesh
            //   encodeMeshToFile(decodedGeometry, decoder);

            //   decoderModule.destroy(decoder);
            //   decoderModule.destroy(decodedGeometry);

            // 5120 (BYTE)	1
            // 5121 (UNSIGNED_BYTE)	1
            // 5122 (SHORT)	2

            if (chunks[1].dataView)
            {
                if (view || acc.sparse)
                {
                    const num = acc.count * numComps;
                    let accPos = 0;
                    let stride = 0;
                    let dataBuff = null;

                    if (view)
                    {
                        accPos = (view.byteOffset || 0) + (acc.byteOffset || 0);
                        stride = view.byteStride || 0;
                    }

                    if (!view) // sparse accessors without a bufferView start with zeros
                    {
                        dataBuff = new COMPONENT_ARRAYS[acc.componentType](num);
                        dataBuff.cblStride = numComps;
                    }
                    else if (acc.componentType == 5126 || acc.componentType == 5125) // 4byte FLOAT or INT
                    {
                        stride = stride || 4;

                        const isInt = acc.componentType == 5125;
                        if (isInt) dataBuff = new Uint32Array(num);
                        else dataBuff = new Float32Array(num);

                        dataBuff.cblStride = numComps;

                        for (j = 0; j < num; j++)
                        {
                            if (isInt) dataBuff[j] = chunks[1].dataView.getUint32(accPos, le);
                            else dataBuff[j] = chunks[1].dataView.getFloat32(accPos, le);

                            if (stride != 4 && (j + 1) % numComps === 0) accPos += stride - (numComps * 4);
                            accPos += 4;
                        }
                    }
                    else if (acc.componentType == 5123 || acc.componentType == 5122) // UNSIGNED_SHORT or SHORT
                    {
                        stride = stride || 2;

                        const isSigned = acc.componentType == 5122;
                        if (isSigned) dataBuff = new Int16Array(num);
                        else dataBuff = new Uint16Array(num);

                        dataBuff.cblStride = numComps;

                        for (j = 0; j < num; j++)
                        {
                            if (isSigned) dataBuff[j] = chunks[1].dataView.getInt16(accPos, le);
                            else dataBuff[j] = chunks[1].dataView.getUint16(accPos, le);

                            if (stride != 2 && (j + 1) % numComps === 0) accPos += stride - (numComps * 2);

                            accPos += 2;
                        }
                    }
                    else if (acc.componentType == 5121 || acc.componentType == 5120) // UNSIGNED_BYTE
                    {
                        stride = stride || 1;

                        if (acc.componentType == 5121) dataBuff = new Uint8Array(num);
                        else dataBuff = new Int8Array(num);

                        dataBuff.cblStride = numComps;

                        for (j = 0; j < num; j++)
                        {
                            if (acc.componentType == 5121)
                                dataBuff[j] = chunks[1].dataView.getUint8(accPos, le);
                            else
                                dataBuff[j] = chunks[1].dataView.getInt8(accPos, le);

                            if (stride != 1 && (j + 1) % numComps === 0) accPos += stride - (numComps * 1);

                            accPos += 1;
                        }
                    }
                    else if (acc.componentType == 5120) // SIGNED_BYTE
                    {
                        stride = stride || 1;

                        dataBuff = new Int8Array(num);
                        dataBuff.cblStride = numComps;

                        for (j = 0; j < num; j++)
                        {
                            dataBuff[j] = chunks[1].dataView.getUint8(accPos, le);

                            if (stride != 1 && (j + 1) % numComps === 0) accPos += stride - (numComps * 1);

                            accPos += 1;
                        }
                    }
                    else
                    {
                        console.error("unknown component type", acc.componentType);
                    }

                    if (acc.sparse) applySparseValues(chunks[1].dataView, views, acc, dataBuff, numComps);

                    const normalizedMax = NORMALIZED_MAX[acc.componentType];
                    if (acc.normalized && normalizedMax)
                    {
                        // -128 and -32768 would be slightly below -1
                        dataBuff = Float32Array.from(dataBuff, (v) => { return Math.max(v / normalizedMax, -1); });
                        dataBuff.cblStride = numComps;
                    }

                    gltf.accBuffers.push(dataBuff);
                }
                else
                {
                    gltf.accBuffers.push(new Int8Array(1));
                    // console.log("has no dataview");
                }
            }
        }
    }

    gltf.timing.push(["Parse mesh groups", Math.round((performance.now() - gltf.startTime))]);
    gltf.json.meshes = gltf.json.meshes || [];

    if (gltf.json.textures)
    {

        for (i = 0; i < gltf.json.textures.length; i++)
            if (!gltf.json.textures[i].hasOwnProperty("source") && gltf.json.textures[i].extensions && gltf.json.textures[i].extensions.EXT_texture_webp)
                gltf.json.textures[i].source = gltf.json.textures[i].extensions.EXT_texture_webp.source;
    }

    if (gltf.json.materials)
    {
        for (i = 0; i < gltf.json.materials.length; i++)
        {
            gltf.materials.push(new GltfMaterial(gltf, gltf.json.materials[i]));
        }
    }

    if (gltf.json.meshes)
    {
        for (i = 0; i < gltf.json.meshes.length; i++)
        {
            const mesh = new gltfMeshGroup(gltf, gltf.json.meshes[i], i);
            gltf.meshes.push(mesh);
        }
    }

    gltf.timing.push(["Parse nodes", Math.round((performance.now() - gltf.startTime))]);

    for (i = 0; i < gltf.json.nodes.length; i++)
    {
        if (gltf.json.nodes[i].children)
            for (j = 0; j < gltf.json.nodes[i].children.length; j++)
            {
                gltf.json.nodes[gltf.json.nodes[i].children[j]].isChild = true;
            }
    }

    for (i = 0; i < gltf.json.nodes.length; i++)
    {
        const node = new gltfNode(gltf.json.nodes[i], gltf);
        gltf.nodes.push(node);
    }

    for (i = 0; i < gltf.nodes.length; i++)
    {
        const node = gltf.nodes[i];

        if (!node.children) continue;
        for (let j = 0; j < node.children.length; j++)
        {
            gltf.nodes[node.children[j]].parent = node;
        }
    }

    for (i = 0; i < gltf.nodes.length; i++)
    {
        gltf.nodes[i].initSkin();
    }

    let variantNames = [];
    if (gltf.json.extensions && gltf.json.extensions.KHR_materials_variants)
    {
        for (i = 0; i < gltf.json.extensions.KHR_materials_variants.variants.length; i++)
        {
            console.log("variant", gltf.json.extensions.KHR_materials_variants.variants[i]);
            variantNames.push(gltf.json.extensions.KHR_materials_variants.variants[i].name);
        }
    }

    if (gltf.json.extensions && gltf.json.extensions.KHR_lights_punctual)
    {
        for (i = 0; i < gltf.json.extensions.KHR_lights_punctual.lights.length; i++)
        {

        }
    }

    outVariants.setRef(variantNames);

    needsMatUpdate = true;

    gltf.timing.push(["load anims", Math.round((performance.now() - gltf.startTime))]);

    if (gltf.json.animations) loadAnims(gltf);

    gltf.timing.push(["load cameras", Math.round((performance.now() - gltf.startTime))]);

    if (gltf.json.cameras) loadCams(gltf);

    gltf.timing.push(["finished", Math.round((performance.now() - gltf.startTime))]);

    if (freeMem.get() == "All")
    {
        // gltf.buffers=[]
        gltf.json.buffers = [];
        gltf.chunks = [];
        // console.log(gltf);
        for (let i = 0; i < gltf.meshes.length; i++)
        {
            gltf.meshes[i].disposeGeometries();
        }
        outJson.setRef(gltf.json);
        // console.log("clear...",gltf);
    }

    return gltf;
}
