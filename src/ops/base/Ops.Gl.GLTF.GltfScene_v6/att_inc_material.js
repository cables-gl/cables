let whiteTex = null;
let neutralNormalTex = null;
let greyTex = null;

// inverse of the pow(2.2) in the material shaders
function linearToSrgb(x)
{
    return Math.max(0, x) ** (1 / 2.2);
}

function getTextureSourceForIndex(gltf, idx)
{
    let t = gltf.json.textures[idx];
    if (t.extensions && t.extensions.KHR_texture_basisu) t = t.extensions.KHR_texture_basisu;

    return t.source;
}

function getTextureSamplerForIndex(gltf, idx)
{
    let t = gltf.json.textures[idx];
    if (t.extensions && t.extensions.KHR_texture_basisu) t = t.extensions.KHR_texture_basisu;

    if (gltf.json.samplers) return gltf.json.samplers[t.sampler];
    else return null;
}

let GltfMaterial = class
{
    _matDiffuseColor = [1, 1, 1, 1];
    _matPbrMetalness = 0.0;
    _matPbrRoughness = 1.0;
    _matUnlit = 0;
    _matTexNormal = null;
    _matTexDiffuse = null;
    _matTexLightmap = null;
    _matTexOcclusion = null;
    _matTexMetalRough = null;
    _matTexEmissive = null;
    _matEmissive = [0, 0, 0];
    _matEmissiveStrength = 1;
    texTransform = [1, 1, 0, 0];
    doubleSided = false;
    whichFace = 0;
    _pushedDepth = false;
    _pushedCullFace = false;
    _pushedCullFaceFacing = false;

    constructor(gltf, obj)
    {
        this.json = obj || {};
        if (!whiteTex) whiteTex = CGL.Texture.getColorTexture(cgl, 255, 255, 255, 1);
        if (!neutralNormalTex) neutralNormalTex = CGL.Texture.getColorTexture(cgl, 128, 128, 255, 1);
        if (!greyTex) greyTex = CGL.Texture.getColorTexture(cgl, 128, 128, 128, 1);
        whiteTex.disposable = false;
        neutralNormalTex.disposable = false;
        greyTex.disposable = false;
        this.doubleSided = this.json.doubleSided;

        if (this.json.extensions && this.json.extensions.hasOwnProperty("KHR_materials_unlit")) this._matUnlit = 1;

        if (this.json.emissiveFactor) this._matEmissive = this.json.emissiveFactor;
        if (this.json.extensions && this.json.extensions.KHR_materials_emissive_strength && this.json.extensions.KHR_materials_emissive_strength.hasOwnProperty("emissiveStrength"))
            this._matEmissiveStrength = this.json.extensions.KHR_materials_emissive_strength.emissiveStrength;

        // if (this.json.extensions && this.json.extensions.hasOwnProperty("KHR_materials_ior"))
        // console.log("todo: ior", this.json.extensions.KHR_materials_ior.ior);

        // if (this.json.extensions && this.json.extensions.hasOwnProperty("KHR_materials_clearcoat"))
        // console.log("todo: clearcoat", this.json.extensions.KHR_materials_clearcoat.clearcoatFactor);

        if (this.json.extensions && this.json.extensions.hasOwnProperty("CABLES_materials_lightmap"))
        {
            if (this.json.extensions.CABLES_materials_lightmap.lightMapTexture)
            {
                const idx = getTextureSourceForIndex(gltf, this.json.extensions.CABLES_materials_lightmap.lightMapTexture.index);
                gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.extensions.CABLES_materials_lightmap.lightMapTexture);
                this._matTexLightmap = gltf.textures[idx];
            }
        }

        if (this.json.pbrMetallicRoughness)
        {
            if (this.json.pbrMetallicRoughness.hasOwnProperty("baseColorFactor"))
            {
                // linear in the file, materials expect srgb
                const [r, g, b, a] = this.json.pbrMetallicRoughness.baseColorFactor;
                this._matDiffuseColor = [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b), a];
            }
            if (this.json.pbrMetallicRoughness.hasOwnProperty("metallicFactor")) this._matPbrMetalness = this.json.pbrMetallicRoughness.metallicFactor;
            else this._matPbrMetalness = 1;

            if (this.json.pbrMetallicRoughness.hasOwnProperty("roughnessFactor")) this._matPbrRoughness = this.json.pbrMetallicRoughness.roughnessFactor;
            if (this.json.pbrMetallicRoughness.hasOwnProperty("baseColorTexture"))
            {
                const idx = getTextureSourceForIndex(gltf, this.json.pbrMetallicRoughness.baseColorTexture.index);

                gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.pbrMetallicRoughness.baseColorTexture, getTextureSamplerForIndex(gltf, this.json.pbrMetallicRoughness.baseColorTexture.index));

                this._matTexDiffuse = gltf.textures[idx];

                if (this.json.pbrMetallicRoughness.baseColorTexture.extensions && this.json.pbrMetallicRoughness.baseColorTexture.extensions.KHR_texture_transform)
                {
                    const transform = this.json.pbrMetallicRoughness.baseColorTexture.extensions.KHR_texture_transform;
                    const scale = transform.scale || [1, 1];
                    const offset = transform.offset || [0, 0];

                    this.texTransform = [scale[0], scale[1], offset[0], offset[1]];
                }
            }
            if (this.json.pbrMetallicRoughness.hasOwnProperty("metallicRoughnessTexture"))
            {
                const idx = getTextureSourceForIndex(gltf, this.json.pbrMetallicRoughness.metallicRoughnessTexture.index);
                gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.pbrMetallicRoughness.metallicRoughnessTexture);
                this._matTexMetalRough = gltf.textures[idx];
            }
        }
        if (this.json.hasOwnProperty("normalTexture"))
        {
            const idx = getTextureSourceForIndex(gltf, this.json.normalTexture.index);
            gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.normalTexture);
            this._matTexNormal = gltf.textures[idx];
        }

        if (this.json.hasOwnProperty("emissiveTexture"))
        {
            const idx = getTextureSourceForIndex(gltf, this.json.emissiveTexture.index);
            gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.emissiveTexture);
            this._matTexEmissive = gltf.textures[idx];
        }
        if (this.json.hasOwnProperty("occlusionTexture"))
        {
            const idx = getTextureSourceForIndex(gltf, this.json.occlusionTexture.index);
            gltf.textures[idx] = gltf.textures[idx] || new GltfTexture(gltf, idx, this.json.occlusionTexture);
            this._matTexOcclusion = gltf.textures[idx];
        }

        if (inSetGlStates.get())
        {
            this.whichFace = cgl.CULL_MODES[CABLES.CG.CULL_BACK];
            if (this.doubleSided) this.whichFace = cgl.CULL_MODES[CABLES.CG.CULL_NONE];
        }
    }

    get name()
    {
        return this.json.name || "unnamed material";
    }

    bind(cgl, currentShader)
    {
        if (!currentShader) return console.log("no shader");
        if (!currentShader.materialPropUniforms) return console.log("noo");
        this.boundShader = currentShader;

        const uniPbrMetalness = currentShader.materialPropUniforms.pbrMetalness;
        const uniPbrRoughness = currentShader.materialPropUniforms.pbrRoughness;
        const uniDiff = currentShader.materialPropUniforms.diffuseColor;
        const uniTexDiff = currentShader.materialPropUniforms.diffuseTexture;
        const uniTexMr = currentShader.materialPropUniforms.metalRoughnessTexture;
        const uniTexOcc = currentShader.materialPropUniforms.occlusionTexture;
        const uniTexLight = currentShader.materialPropUniforms.lightmapTexture;
        const uniTexNormal = currentShader.materialPropUniforms.normalTexture;
        const uniUnlit = currentShader.materialPropUniforms.unlit;
        const uniTexTrans = currentShader.materialPropUniforms.texTransform;
        const uniEmissive = currentShader.materialPropUniforms.emissiveColor;
        const uniEmissiveStrength = currentShader.materialPropUniforms.emissiveStrength;
        const uniTexEmissive = currentShader.materialPropUniforms.emissionTexture;

        if (uniEmissive)
        {
            const v = uniEmissive.getValue();
            this._matEmissiveOrig = [v[0], v[1], v[2]];
            uniEmissive.setValue(this._matEmissive);
        }
        if (uniEmissiveStrength)
        {
            this._matEmissiveStrengthOrig = uniEmissiveStrength.getValue();
            uniEmissiveStrength.setValue(this._matEmissiveStrength);
        }

        if (uniUnlit)
        {
            uniUnlit.setValue(this._matUnlit);
            // console.log("this._matUnlit",this._matUnlit);
        }
        if (uniDiff && this._matDiffuseColor)
        {
            // console.log("joo uniDiff");
            this._matDiffuseColorOrig = [uniDiff.getValue()[0], uniDiff.getValue()[1], uniDiff.getValue()[2], uniDiff.getValue()[3]];
            uniDiff.setValue(this._matDiffuseColor);
        }

        if (uniPbrMetalness && !(uniTexMr && uniTexMr.isValidLoc()))
            if (this._matPbrMetalness != null)
            {
                this._matPbrMetalnessOrig = uniPbrMetalness.getValue();
                uniPbrMetalness.setValue(this._matPbrMetalness);
            }

        if (uniPbrRoughness && !(uniTexMr && uniTexMr.isValidLoc()))
            if (this._matPbrRoughness != null)
            {
                this._matPbrRoughnessOrig = uniPbrRoughness.getValue();
                uniPbrRoughness.setValue(this._matPbrRoughness);
            }

        if (inUseMatTexProps.get())
        {

            let depthTest = true;
            let depthWrite = true;

            if (inSetGlStates.get() && this.json.alphaMode == "BLEND") depthWrite = false;
            op.patch.cg.pushDepthTest(depthTest);
            op.patch.cg.pushDepthWrite(depthWrite);
            this._pushedDepth = true;

            let whichFace = cgl.CULL_MODES[CABLES.CG.CULL_BACK];
            if (this.doubleSided) whichFace = cgl.CULL_MODES[CABLES.CG.CULL_NONE];

            if (inSetGlStates.get())
            {
                cgl.pushCullFace(!this.doubleSided);
                this._pushedCullFace = true;

                if (this.whichFace)
                {
                    cgl.pushCullFaceFacing(this.whichFace);
                    this._pushedCullFaceFacing = true;
                }
            }

            if (uniTexTrans)
            {
                const [scaleX, scaleY, offsetX, offsetY] = this.texTransform;

                // materials flip y before the transform, gltf expects it after
                const flippedOffsetY = 1 - scaleY - offsetY;

                uniTexTrans.setValue([scaleX, scaleY, offsetX, currentShader.hasDefine("FLIP_TEX") ? offsetY : flippedOffsetY]);
            }

            if (uniTexDiff && uniTexDiff.isValidLoc())
                currentShader.setUniformTexture(currentShader.materialPropUniforms.diffuseTexture, (this._matTexDiffuse || whiteTex).tex, cgl.gl.TEXTURE_2D);

            if (uniTexMr && uniTexMr.isValidLoc())
            {
                if (this._matTexMetalRough)
                {
                    uniPbrRoughness?.setValue(1);
                    uniPbrMetalness?.setValue(1);
                    currentShader.setUniformTexture(currentShader.materialPropUniforms.metalRoughnessTexture, this._matTexMetalRough.tex, cgl.gl.TEXTURE_2D);
                }
                else
                {
                    uniPbrRoughness?.setValue(this._matPbrRoughness);
                    uniPbrMetalness?.setValue(this._matPbrMetalness);
                    currentShader.setUniformTexture(currentShader.materialPropUniforms.metalRoughnessTexture, whiteTex.tex, cgl.gl.TEXTURE_2D);
                }
            }

            if (uniTexOcc && uniTexOcc.isValidLoc())
                currentShader.setUniformTexture(currentShader.materialPropUniforms.occlusionTexture, (this._matTexOcclusion || whiteTex).tex, cgl.gl.TEXTURE_2D);

            if (uniTexLight && uniTexLight.isValidLoc())
                currentShader.setUniformTexture(currentShader.materialPropUniforms.lightmapTexture, (this._matTexLightmap || whiteTex).tex, cgl.gl.TEXTURE_2D);

            // PbrMaterial_v2 stores a port in emissionTexture, only v3 (which has emissiveColor) stores the uniform
            if (uniEmissive && uniTexEmissive && uniTexEmissive.isValidLoc())
                currentShader.setUniformTexture(uniTexEmissive, (this._matTexEmissive || whiteTex).tex, cgl.gl.TEXTURE_2D);

            if (uniTexNormal && uniTexNormal.isValidLoc())
            {
                if (this._matTexNormal)
                    currentShader.setUniformTexture(currentShader.materialPropUniforms.normalTexture, this._matTexNormal.tex, cgl.gl.TEXTURE_2D);
                else
                    currentShader.setUniformTexture(currentShader.materialPropUniforms.normalTexture, neutralNormalTex.tex, cgl.gl.TEXTURE_2D);
            }
        }
    }

    unbind(cgl, currentShader)
    {
        if (!currentShader) return;
        const uniDiff = currentShader.uniformColorDiffuse;

        const uniPbrMetalness = currentShader.uniformPbrMetalness;
        const uniPbrRoughness = currentShader.uniformPbrRoughness;

        if (this._pushedDepth)
        {
            op.patch.cg.popDepthTest();
            op.patch.cg.popDepthWrite();
            this._pushedDepth = false;
        }

        if (uniDiff && this._matDiffuseColor) uniDiff.setValue(this._matDiffuseColorOrig);
        if (uniPbrMetalness && this._matPbrMetalnessOrig != undefined) uniPbrMetalness.setValue(this._matPbrMetalnessOrig);
        if (uniPbrRoughness && this._matPbrRoughnessOrig != undefined) uniPbrRoughness.setValue(this._matPbrRoughnessOrig);

        const uniEmissive = currentShader.materialPropUniforms.emissiveColor;
        if (uniEmissive && this._matEmissiveOrig) uniEmissive.setValue(this._matEmissiveOrig);
        const uniEmissiveStrength = currentShader.materialPropUniforms.emissiveStrength;
        if (uniEmissiveStrength && this._matEmissiveStrengthOrig != undefined) uniEmissiveStrength.setValue(this._matEmissiveStrengthOrig);

        const uniTexNormal = currentShader.materialPropUniforms.normalTexture;
        if (uniTexNormal) currentShader.setUniformTexture(currentShader.materialPropUniforms.normalTexture, neutralNormalTex.tex, cgl.gl.TEXTURE_2D);

        const uniTexOcclusion = currentShader.materialPropUniforms.occlusionTexture;
        if (uniTexOcclusion) currentShader.setUniformTexture(currentShader.materialPropUniforms.occlusionTexture, whiteTex.tex, cgl.gl.TEXTURE_2D);

        const uniTexDiff = currentShader.materialPropUniforms.diffuseTexture;
        if (uniTexDiff) currentShader.setUniformTexture(currentShader.materialPropUniforms.diffuseTexture, whiteTex.tex, cgl.gl.TEXTURE_2D);

        const uniTexMr = currentShader.materialPropUniforms.metalRoughnessTexture;
        if (uniTexMr) currentShader.setUniformTexture(currentShader.materialPropUniforms.metalRoughnessTexture, whiteTex.tex, cgl.gl.TEXTURE_2D);

        if (this._pushedCullFace)
        {
            cgl.popCullFace();
            this._pushedCullFace = false;
        }
        if (this._pushedCullFaceFacing)
        {
            cgl.popCullFaceFacing();
            this._pushedCullFaceFacing = false;
        }

    }
};
