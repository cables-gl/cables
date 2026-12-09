const gltfNode = class
{
    name = "new node";
    copies = [];
    warning = "";
    order = 0;
    needsSort = true;
    hidden = false;
    mat = mat4.create();
    _animActions = {};
    animWeights = [];
    _animMat = mat4.create();
    _tempMat = mat4.create();
    _tempQuat = quat.create();
    _tempRotmat = mat4.create();
    mesh = null;
    children = [];
    _node = null;
    _gltf = null;
    absMat = mat4.create();
    addTranslate = null;
    _tempAnimScale = null;
    addMulMat = null;
    skinRenderer = null;
    instancer = null;

    constructor(node, gltf)
    {
        this._gltf = gltf;
        this._node = node;
        this.isChild = node.isChild || false;
        this.name = node.name;

        this.updateMatrix();

        if (!node.name)
            if (node.hasOwnProperty("mesh")) this.name = "unnamed";
            else this.name = "unnamed node " + CABLES.simpleId();

        if (node.hasOwnProperty("camera")) this.camera = node.camera;

        this.extensions = node.extensions || [];
        if (this._node.scale && (this._node.scale[0] < 0 || this._node.scale[1] < 0 || this._node.scale[2] < 0)) this.warning = "NEG SCALE";

    }

    get skin()
    {
        if (this._node.hasOwnProperty("skin")) return this._node.skin;
        else return -1;
    }

    copy()
    {
        this.isCopy = true;
        const n = new gltfNode(this._node, this._gltf);
        n.copyOf = this;

        n._animActions = this._animActions;
        n.children = this.children;
        if (this.skin) n.skinRenderer = new GltfSkin(this);

        this.updateMatrix();
        return n;
    }

    hasSkin()
    {
        if (this._node.hasOwnProperty("skin")) return this._gltf.json.skins[this._node.skin].name || "unknown";
        return false;
    }

    initSkin()
    {
        if (this.skin > -1)
        {
            this.skinRenderer = new GltfSkin(this);
        }
    }

    updateMatrix()
    {
        mat4.identity(this.mat);
        if (this._node.translation) mat4.translate(this.mat, this.mat, this._node.translation);

        if (this._node.rotation)
        {
            const rotmat = mat4.create();
            this._rot = this._node.rotation;

            mat4.fromQuat(rotmat, this._node.rotation);
            mat4.mul(this.mat, this.mat, rotmat);
        }

        if (this._node.scale)
        {
            this._scale = this._node.scale;
            mat4.scale(this.mat, this.mat, this._scale);
        }

        if (this._node.hasOwnProperty("mesh"))
        {
            this.mesh = this._gltf.meshes[this._node.mesh];
            if (this.extensions && this.extensions.EXT_mesh_gpu_instancing)
            {
                const inst = this.extensions.EXT_mesh_gpu_instancing;
                const attr = inst.attributes;
                const acc = this._gltf.json.accessors;

                const translations = attr.hasOwnProperty("TRANSLATION") ? this._gltf.accBuffers[attr.TRANSLATION] : null;
                const rotations = attr.hasOwnProperty("ROTATION") ? this._gltf.accBuffers[attr.ROTATION] : null;
                const scales = attr.hasOwnProperty("SCALE") ? this._gltf.accBuffers[attr.SCALE] : null;

                const attrNames = Object.keys(attr);
                const num = attrNames.length ? acc[attr[attrNames[0]]].count : 0;

                const instanceMatrices = new Float32Array(num * 16);

                const t = vec3.create();
                const q = quat.create();
                const sc = vec3.create();
                const m = mat4.create();

                for (let i = 0; i < num; i++)
                {
                    if (translations) vec3.set(t, translations[i * 3 + 0], translations[i * 3 + 1], translations[i * 3 + 2]);
                    else vec3.set(t, 0, 0, 0);

                    if (rotations)
                    {
                        quat.set(q, rotations[i * 4 + 0], rotations[i * 4 + 1], rotations[i * 4 + 2], rotations[i * 4 + 3]);
                        quat.normalize(q, q);
                    }
                    else quat.identity(q);

                    if (scales) vec3.set(sc, scales[i * 3 + 0], scales[i * 3 + 1], scales[i * 3 + 2]);
                    else vec3.set(sc, 1, 1, 1);

                    mat4.fromRotationTranslationScale(m, q, t, sc);
                    instanceMatrices.set(m, i * 16);
                }

                if (num > 0 && inGpuInstancing.get()) this.instancer = new GltfInstancer(this, instanceMatrices);

            }
        }

        if (this._node.children)
        {
            for (let i = 0; i < this._node.children.length; i++)
            {
                this._gltf.json.nodes[this._node.children[i]].isChild = true;
                if (this._gltf.nodes[this._node.children[i]]) this._gltf.nodes[this._node.children[i]].isChild = true;
                this.children.push(this._node.children[i]);
            }
        }
    }

    unHide()
    {
        this.hidden = false;
        for (let i = 0; i < this.children.length; i++)
            if (this.children[i].unHide) this.children[i].unHide();
    }

    calcBounds(gltf, mat, bounds)
    {
        const localMat = mat4.create();

        if (mat) mat4.copy(localMat, mat);
        if (this.mat) mat4.mul(localMat, localMat, this.mat);

        if (this.mesh)
        {
            const numInst = this.instancer ? this.instancer.num : 1;
            const instMat = mat4.create();

            for (let i = 0; i < numInst; i++)
            {
                const bb = this.mesh.bounds.copy();
                if (this.instancer)
                {
                    mat4.mul(instMat, localMat, this.instancer.matrices.subarray(i * 16, i * 16 + 16));
                    bb.mulMat4(instMat);
                }
                else bb.mulMat4(localMat);

                bounds.applyBoundingBox(bb);

                if (bounds.changed)
                {
                    boundingPoints.push(bb._min[0] || 0, bb._min[1] || 0, bb._min[2] || 0, bb._max[0] || 0, bb._max[1] || 0, bb._max[2] || 0);
                }
            }
        }

        for (let i = 0; i < this.children.length; i++)
        {
            if (gltf.nodes[this.children[i]] && gltf.nodes[this.children[i]].calcBounds)
            {
                const b = gltf.nodes[this.children[i]].calcBounds(gltf, localMat, bounds);

                bounds.applyBoundingBox(b);
            }
        }

        if (bounds.changed) return bounds;
        else return null;
    }

    setAnimAction(name)
    {
        if (!name) return;

        this._currentAnimaction = name;

        if (name && !this._animActions[name]) return null;

        for (let path in this._animActions[name])
        {
            if (path == "translation") this._animTrans = this._animActions[name][path];
            else if (path == "rotation") this._animRot = this._animActions[name][path];
            else if (path == "scale") this._animScale = this._animActions[name][path];
            else if (path == "weights") this.animWeights = this._animActions[name][path];
        }
    }

    setAnim(path, name, anims)
    {
        if (!path || !name || !anims) return;

        this._animActions[name] = this._animActions[name] || {};

        // debugger;

        // for (let i = 0; i < this.copies.length; i++) this.copies[i]._animActions = this._animActions;

        if (this._animActions[name][path]) op.log("[gltfNode] animation action path already exists", name, path, this._animActions[name][path]);

        this._animActions[name][path] = anims;

        if (path == "translation") this._animTrans = anims;
        else if (path == "rotation") this._animRot = anims;
        else if (path == "scale") this._animScale = anims;
        else if (path == "weights") this.animWeights = this._animActions[name][path];
    }

    modelMatLocal()
    {
        return this._animMat || this.mat;
    }

    modelMatAbs()
    {
        return this.absMat;
    }

    transform(cgl, _time)
    {
        if (!_time && _time != 0) _time = time;

        this._lastTimeTrans = _time;

        gltfTransforms++;

        if (!this._animTrans && !this._animRot && !this._animScale)
        {
            mat4.mul(cgl.mMatrix, cgl.mMatrix, this.mat);
            this._animMat = null;
        }
        else
        {
            this._animMat = this._animMat || mat4.create();
            mat4.identity(this._animMat);

            const playAnims = true;

            if (playAnims && this._animTrans)
            {
                mat4.translate(this._animMat, this._animMat, [
                    this._animTrans[0].getValue(_time),
                    this._animTrans[1].getValue(_time),
                    this._animTrans[2].getValue(_time)]);
            }
            else
            if (this._node.translation) mat4.translate(this._animMat, this._animMat, this._node.translation);

            if (playAnims && this._animRot)
            {
                if (this._animRot[0].defaultEasing == CABLES.Anim.EASING_LINEAR) CABLES.Anim.slerpQuaternion(_time, this._tempQuat, this._animRot[0], this._animRot[1], this._animRot[2], this._animRot[3]);
                else if (this._animRot[0].defaultEasing == CABLES.Anim.EASING_ABSOLUTE)
                {
                    this._tempQuat[0] = this._animRot[0].getValue(_time);
                    this._tempQuat[1] = this._animRot[1].getValue(_time);
                    this._tempQuat[2] = this._animRot[2].getValue(_time);
                    this._tempQuat[3] = this._animRot[3].getValue(_time);
                }
                else if (this._animRot[0].defaultEasing == CABLES.Anim.EASING_CUBICSPLINE)
                {
                    CABLES.Anim.slerpQuaternion(_time, this._tempQuat, this._animRot[0], this._animRot[1], this._animRot[2], this._animRot[3]);
                }

                mat4.fromQuat(this._tempMat, this._tempQuat);
                mat4.mul(this._animMat, this._animMat, this._tempMat);
            }
            else if (this._rot)
            {
                mat4.fromQuat(this._tempRotmat, this._rot);
                mat4.mul(this._animMat, this._animMat, this._tempRotmat);
            }

            if (playAnims && this._animScale)
            {
                if (!this._tempAnimScale) this._tempAnimScale = [1, 1, 1];
                this._tempAnimScale[0] = this._animScale[0].getValue(_time);
                this._tempAnimScale[1] = this._animScale[1].getValue(_time);
                this._tempAnimScale[2] = this._animScale[2].getValue(_time);
                mat4.scale(this._animMat, this._animMat, this._tempAnimScale);
            }
            else if (this._scale) mat4.scale(this._animMat, this._animMat, this._scale);

            mat4.mul(cgl.mMatrix, cgl.mMatrix, this._animMat);
        }

        if (this.animWeights)
        {
            this.weights = this.weights || [];

            let str = "";
            for (let i = 0; i < this.animWeights.length; i++)
            {
                this.weights[i] = this.animWeights[i].getValue(_time);
                str += this.weights[i] + "/";
            }

            // this.mesh.weights=this.animWeights.get(_time);
        }

        if (this.addTranslate) mat4.translate(cgl.mMatrix, cgl.mMatrix, this.addTranslate);

        if (this.addMulMat) mat4.mul(cgl.mMatrix, cgl.mMatrix, this.addMulMat);

        mat4.copy(this.absMat, cgl.mMatrix);
    }

    sort()
    {
        this.needsSort = true;

        for (let i = 0; i < this.children.length; i++)
        {
            // console.log(this.name+" "+i+": - "+this.children[i].name);
            if (gltf.nodes[this.children[i]]) gltf.nodes[this.children[i]].sort();
        }
    }

    render(cgl, dontTransform, dontDrawMesh, ignoreMaterial, ignoreChilds, drawHidden, _time)
    {
        if (!dontTransform) cgl.pushModelMatrix();
        if (this.needsSort)
        {
            this.children.sort((a, b) =>
            {
                return gltf.nodes[a].order - gltf.nodes[b].order;
            });
            // for (let index = 0; index < this.sortedChildren.length; index++)
            // {
            //     console.log(this.sortedChildren[index].name, this.children[index].name);
            // }
            this.needsSort = false;
        }
        if (_time === undefined) _time = gltf.time;

        if (!dontTransform || this.skinRenderer) this.transform(cgl, _time);

        if (this.hidden && !drawHidden) {}
        else
        {
            if (this.skinRenderer)
            {
                this.skinRenderer.time = _time;
                if (!dontDrawMesh)
                    this.mesh.render(cgl, ignoreMaterial, this.skinRenderer, _time, this.weights, this.instancer);
            }
            else
            {
                if (this.mesh && !dontDrawMesh)
                    this.mesh.render(cgl, ignoreMaterial, null, _time, this.weights, this.instancer);
            }
        }

        if (!ignoreChilds && !this.hidden)
            for (let i = 0; i < this.children.length; i++)
            {
                // console.log(this.name+" "+i+": - "+this.children[i].name);
                if (gltf.nodes[this.children[i]])
                    gltf.nodes[this.children[i]].render(cgl, dontTransform, dontDrawMesh, ignoreMaterial, ignoreChilds, drawHidden, _time);
            }
        if (!dontTransform) cgl.popModelMatrix();
    }
};
