const gltfMeshGroup = class
{
    constructor(gltf, m, index)
    {
        this.bounds = new CABLES.CG.BoundingBox();
        this.meshes = [];

        m.name = m.name || ("unnamed mesh " + unknownCount++);

        this.name = m.name;
        const prims = m.primitives;

        for (let i = 0; i < prims.length; i++)
        {
            const mesh = new gltfMesh(this.name, prims[i], gltf, (mesh) =>
            {
                mesh.extras = m.extras;
                this.bounds.applyBoundingBox(mesh.bounds);
            });

            mesh.submeshIndex = i;
            this.meshes.push(mesh);
        }
    }

    render(cgl, ignoreMat, skinRenderer, _time, weights, instancer)
    {
        for (let i = 0; i < this.meshes.length; i++)
        {
            const useMat = gltf.shaders[this.meshes[i].material];

            if (!ignoreMat && useMat) cgl.pushShader(gltf.shaders[this.meshes[i].material]);
            if (skinRenderer) skinRenderer.renderStart(cgl, _time);
            if (weights) this.meshes[i].weights = weights;
            this.meshes[i].render(cgl, ignoreMat, skinRenderer, _time, instancer);
            if (skinRenderer) skinRenderer.renderFinish(cgl);
            if (!ignoreMat && useMat) cgl.popShader();
        }
    }

    dispose()
    {
        for (let i = 0; i < this.meshes.length; i++)
            if (this.meshes[i])
                this.meshes[i].dispose();
    }

    disposeGeometries()
    {
        for (let i = 0; i < this.meshes.length; i++)
            if (this.meshes[i])
                this.meshes[i].disposeGeometries();
    }
};
