// utility
const cgl = op.patch.cgl;
// inputs
const inTrigger = op.inTrigger("render");

const inDiffuseR = op.inFloat("R", Math.random());
const inDiffuseG = op.inFloat("G", Math.random());
const inDiffuseB = op.inFloat("B", Math.random());
const inDiffuseA = op.inFloatSlider("A", 1);
const diffuseColors = [inDiffuseR, inDiffuseG, inDiffuseB, inDiffuseA];
op.setPortGroup("Diffuse Color", diffuseColors);

const inRoughness = op.inFloatSlider("Roughness", 0.5);
const inMetalness = op.inFloatSlider("Metalness", 0.0);
const inAlphaMode = op.inSwitch("Alpha Mode", ["Opaque", "Masked", "Dithered", "Blend"], "Blend");

const inUseClearCoat = op.inBool("Use Clear Coat", false);
const inClearCoatIntensity = op.inFloatSlider("Clear Coat Intensity", 1.0);
const inClearCoatRoughness = op.inFloatSlider("Clear Coat Roughness", 0.5);
const inUseNormalMapForCC = op.inBool("Use Normal map for Clear Coat", false);
const inTexClearCoatNormal = op.inTexture("Clear Coat Normal map");

const inUseThinFilm = op.inBool("Use Thin Film", false);
const inThinFilmIntensity = op.inFloatSlider("Thin Film Intensity", 1.0);
const inThinFilmIOR = op.inFloat("Thin Film IOR", 1.3);
const inThinFilmThickness = op.inFloat("Thin Film Thickness (nm)", 600.0);

const inTFThicknessTexMin = op.inFloat("Thickness Tex Min", 300.0);
const inTFThicknessTexMax = op.inFloat("Thickness Tex Max", 600.0);

const inUseGlitter = op.inValueBool("Use Glitter", false);
const inGlitterIntensity = op.inFloatSlider("Glitter Mix", 1.0);
const inGlitterDensity = op.inFloatSlider("Glitter Density", 1.0);
const inGlitterCellSize = op.inFloatSlider("Glitter Cell Size", 0.25);
const inGlitterRoughness = op.inFloatSlider("Glitter Roughness", 0.3);
const inGlitterEnvRoughness = op.inFloatSlider("Glitter Lookup Roughness", 0.3);

const inTonemapping = op.inSwitch("Tonemapping", ["None", "sRGB", "HejiDawson", "Photographic"], "sRGB");
const inTonemappingExposure = op.inFloat("Exposure", 1.0);

const inEmissiveR = op.inFloatSlider("Emissive R", 0);
const inEmissiveG = op.inFloatSlider("Emissive G", 0);
const inEmissiveB = op.inFloatSlider("Emissive B", 0);
const inEmissiveStrength = op.inFloat("Emissive Strength", 1.0);
const inTexEmission = op.inTexture("Emission");

const inToggleGR = op.inBool("Disable geometric roughness", false);
const inToggleNMGR = op.inBool("Use roughness from normal map", false);
const inUseVertexColours = op.inBool("Use Vertex Colours", false);
const inVertexColourMode = op.inSwitch("Vertex Colour Mode", ["colour", "AORM", "AO", "R", "M", "lightmap"], "colour");
const inHeightDepth = op.inFloat("Height Intensity", 1.0);
const inUseOptimizedHeight = op.inBool("Faster heightmapping", false);
const inDoubleSided = op.inBool("Double Sided", false);

// texture inputs
const inTexIBLLUT = op.inTexture("IBL LUT");
const inTexIrradiance = op.inTexture("Diffuse Irradiance");
const inTexPrefiltered = op.inTexture("Pre-filtered envmap");
const inMipLevels = op.inInt("Num mip levels");

const inTexAlbedo = op.inTexture("Albedo");
const inTexAO = op.inTexture("Occlusion");
const inTexRM = op.inTexture("Roughness/Metallic");
const inTexNormal = op.inTexture("Normal map");
const inTexHeight = op.inTexture("Height");
const inLightmap = op.inTexture("Lightmap");
const inTexThinFilm = op.inTexture("Thin Film");
const inTexGlitterMask = op.inTexture("Glitter Mask");

const inDiffuseIntensity = op.inFloat("Diffuse Intensity", 1.0);
const inSpecularIntensity = op.inFloat("Specular Intensity", 1.0);
const inLightmapRGBE = op.inBool("Lightmap is RGBE", false);
const inLightmapAO = op.inBool("Lightmap AO only", false);

const inLightmapIntensity = op.inFloat("Lightmap Intensity", 1.0);

const inTexTransRepeatX = op.inFloat("Texture RepeatX", 1);
const inTexTransRepeatY = op.inFloat("Texture RepeatY", 1);
const inTexTransOffsetX = op.inFloat("Texture Offset X", 0);
const inTexTransOffsetY = op.inFloat("Texture Offset Y", 0);

const inMulAlbedo = op.inBool("Multiply Texture Color", false);
const inTexFlip = op.inBool("Flip Textures");

inTrigger.onTriggered = doRender;

// outputs
const outTrigger = op.outTrigger("Next");
const shaderOut = op.outObject("Shader", null, "shader");
shaderOut.ignoreValueSerialize = true;
// UI stuff
op.toWorkPortsNeedToBeLinked(inTrigger);
op.toWorkShouldNotBeChild("Ops.Gl.TextureEffects.ImageCompose", CABLES.Port.TYPE_FUNCTION);

inDiffuseR.setUiAttribs({ "colorPick": true });
inEmissiveR.setUiAttribs({ "colorPick": true });
op.setPortGroup("Shader Parameters", [inRoughness, inMetalness, inAlphaMode]);
op.setPortGroup("Emission", [inEmissiveR, inEmissiveG, inEmissiveB, inEmissiveStrength, inTexEmission]);
op.setPortGroup("Advanced Shader Parameters", [inToggleGR, inToggleNMGR, inUseVertexColours, inVertexColourMode, inHeightDepth, inUseOptimizedHeight, inDoubleSided]);
op.setPortGroup("Textures", [inTexAlbedo, inTexRM, inTexAO, inTexNormal, inTexHeight, inLightmap, inTexThinFilm, inTexGlitterMask]);
op.setPortGroup("Lighting", [inDiffuseIntensity, inSpecularIntensity, inLightmapIntensity, inLightmapRGBE, inLightmapAO, inTexIBLLUT, inTexIrradiance, inTexPrefiltered, inMipLevels]);
op.setPortGroup("Tonemapping", [inTonemapping, inTonemappingExposure]);
op.setPortGroup("Clear Coat", [inUseClearCoat, inClearCoatIntensity, inClearCoatRoughness, inUseNormalMapForCC, inTexClearCoatNormal]);
op.setPortGroup("Thin Film Iridescence", [inUseThinFilm, inThinFilmIntensity, inThinFilmIOR, inThinFilmThickness, inTFThicknessTexMin, inTFThicknessTexMax]);
op.setPortGroup("Glitter", [inUseGlitter, inGlitterIntensity, inGlitterDensity, inGlitterCellSize, inGlitterRoughness, inGlitterEnvRoughness]);

// globals
let PBRShader = new CGL.Shader(cgl, "PBRShader", this);
PBRShader.setModules(["MODULE_VERTEX_POSITION", "MODULE_COLOR", "MODULE_BEGIN_FRAG", "MODULE_VERTEX_MODELVIEW"]);

// light sources (except IBL)
let PBRLightStack = [];
const lightUniforms = [];
const LIGHT_INDEX_REGEX = new RegExp("{{LIGHT_INDEX}}", "g");
const FRAGMENT_HEAD_REGEX = new RegExp("{{PBR_FRAGMENT_HEAD}}", "g");
const FRAGMENT_BODY_REGEX = new RegExp("{{PBR_FRAGMENT_BODY}}", "g");
const lightFragmentHead = attachments.light_head_frag;
const lightFragmentBodies = {
    "point": attachments.light_body_point_frag,
    "directional": attachments.light_body_directional_frag,
    "spot": attachments.light_body_spot_frag
};
const createLightFragmentHead = (n) => { return lightFragmentHead.replace("{{LIGHT_INDEX}}", n); };
const createLightFragmentBody = (n, type) => { return (lightFragmentBodies[type] || "").replace(LIGHT_INDEX_REGEX, n); };
let currentLightCount = -1;
const defaultLightStack = [
    {
        "type": "point",
        "position": [5, 5, 5],
        "color": [1, 1, 1],
        "specular": [1, 1, 1],
        "intensity": 120,
        "attenuation": 0,
        "falloff": 0.5,
        "radius": 60,
        "castLight": 1,
        "nearFar": [0.01, 100]

    }];

if (cgl.glVersion == 1)
{
    if (!cgl.gl.getExtension("EXT_shader_texture_lod"))
    {
        op.log("no EXT_shader_texture_lod texture extension");
        throw "no EXT_shader_texture_lod texture extension";
    }
    else
    {
        PBRShader.enableExtension("GL_EXT_shader_texture_lod");
        cgl.gl.getExtension("OES_texture_float");
        cgl.gl.getExtension("OES_texture_float_linear");
        cgl.gl.getExtension("OES_texture_half_float");
        cgl.gl.getExtension("OES_texture_half_float_linear");

        PBRShader.enableExtension("GL_OES_standard_derivatives");
        PBRShader.enableExtension("GL_OES_texture_float");
        PBRShader.enableExtension("GL_OES_texture_float_linear");
        PBRShader.enableExtension("GL_OES_texture_half_float");
        PBRShader.enableExtension("GL_OES_texture_half_float_linear");
    }
}

buildShader();
// uniforms

const inAlbedoUniform = new CGL.Uniform(PBRShader, "t", "_AlbedoMap");
const inAOUniform = new CGL.Uniform(PBRShader, "t", "_AOMap");
const inRMUniform = new CGL.Uniform(PBRShader, "t", "_RMMap");
const inNormalUniform = new CGL.Uniform(PBRShader, "t", "_NormalMap");
const inEmissionUniform = new CGL.Uniform(PBRShader, "t", "_EmissionMap");
const inCCNormalUniform = new CGL.Uniform(PBRShader, "t", "_CCNormalMap");
const inIBLLUTUniform = new CGL.Uniform(PBRShader, "t", "IBL_BRDF_LUT");
const inIrradianceUniform = new CGL.Uniform(PBRShader, "tc", "_irradiance", 1);
const inPrefilteredUniform = new CGL.Uniform(PBRShader, "tc", "_prefilteredEnvironmentColour", 1);
const inMipLevelsUniform = new CGL.Uniform(PBRShader, "f", "MAX_REFLECTION_LOD", 0);

const inTonemappingExposureUniform = new CGL.Uniform(PBRShader, "f", "tonemappingExposure", inTonemappingExposure);
const inDiffuseIntensityUniform = new CGL.Uniform(PBRShader, "f", "diffuseIntensity", inDiffuseIntensity);
const inSpecularIntensityUniform = new CGL.Uniform(PBRShader, "f", "specularIntensity", inSpecularIntensity);
const inIntensity = new CGL.Uniform(PBRShader, "f", "envIntensity", 1);

const inHeightUniform = new CGL.Uniform(PBRShader, "t", "_HeightMap");
const inLightmapUniform = new CGL.Uniform(PBRShader, "t", "_Lightmap");
const inLightmapIntensityUniform = new CGL.Uniform(PBRShader, "f", "lightmapIntensity", inLightmapIntensity);
const inTexThinFilmUniform = new CGL.Uniform(PBRShader, "t", "_ThinFilmMap");
const inTexGlitterMaskUniform = new CGL.Uniform(PBRShader, "t", "_GlitterMask");

const inDiffuseColor = new CGL.Uniform(PBRShader, "4f", "_Albedo", inDiffuseR, inDiffuseG, inDiffuseB, inDiffuseA);
const inRoughnessUniform = new CGL.Uniform(PBRShader, "f", "_Roughness", inRoughness);
const inMetalnessUniform = new CGL.Uniform(PBRShader, "f", "_Metalness", inMetalness);
const inHeightDepthUniform = new CGL.Uniform(PBRShader, "f", "_HeightDepth", inHeightDepth);
const inClearCoatIntensityUniform = new CGL.Uniform(PBRShader, "f", "_ClearCoatIntensity", inClearCoatIntensity);
const inClearCoatRoughnessUniform = new CGL.Uniform(PBRShader, "f", "_ClearCoatRoughness", inClearCoatRoughness);
const inEmissiveColorUniform = new CGL.Uniform(PBRShader, "3f", "_EmissiveColor", inEmissiveR, inEmissiveG, inEmissiveB);
const inEmissiveStrengthUniform = new CGL.Uniform(PBRShader, "f", "_EmissiveStrength", inEmissiveStrength);

const inThinFilmIntensityUniform = new CGL.Uniform(PBRShader, "f", "_ThinFilmIntensity", inThinFilmIntensity);
const inThinFilmIORUniform = new CGL.Uniform(PBRShader, "f", "_ThinFilmIOR", inThinFilmIOR);
const inThinFilmThicknessUniform = new CGL.Uniform(PBRShader, "f", "_ThinFilmThickness", inThinFilmThickness);

const inTFThicknessTexMinUniform = new CGL.Uniform(PBRShader, "f", "_TFThicknessTexMin", inTFThicknessTexMin);
const inTFThicknessTexMaxUniform = new CGL.Uniform(PBRShader, "f", "_TFThicknessTexMax", inTFThicknessTexMax);
const inUnlitUniform = new CGL.Uniform(PBRShader, "f", "_Unlit", 0);

const inGlitterIntensityUniform = new CGL.Uniform(PBRShader, "f", "_GlitterIntensity", inGlitterIntensity);
const inGlitterRoughnessUniform = new CGL.Uniform(PBRShader, "f", "_GlitterRoughness", inGlitterRoughness);
const inGlitterCellSizeUniform = new CGL.Uniform(PBRShader, "f", "_GlitterCellSize", inGlitterCellSize);
const inGlitterEnvRoughnessUniform = new CGL.Uniform(PBRShader, "f", "_GlitterEnvRoughness", inGlitterEnvRoughness);
const inGlitterDensityUniform = new CGL.Uniform(PBRShader, "f", "_GlitterDensity", inGlitterDensity);

const inPCOrigin = new CGL.Uniform(PBRShader, "3f", "_PCOrigin", [0, 0, 0]);
const inPCboxMin = new CGL.Uniform(PBRShader, "3f", "_PCboxMin", [-1, -1, -1]);
const inPCboxMax = new CGL.Uniform(PBRShader, "3f", "_PCboxMax", [1, 1, 1]);
const uniTexTrans = PBRShader.addUniformFrag("4f", "texTransform", inTexTransRepeatX, inTexTransRepeatY, inTexTransOffsetX, inTexTransOffsetY);

PBRShader.materialPropUniforms = {
    "diffuseTexture": inAlbedoUniform,
    "normalTexture": inNormalUniform,
    "metalRoughnessTexture": inRMUniform,
    "lightmapTexture": inLightmapUniform,
    "emissionTexture": inEmissionUniform,
    "emissiveColor": inEmissiveColorUniform,
    "emissiveStrength": inEmissiveStrengthUniform,
    "occlusionTexture": inAOUniform,
    "diffuseColor": inDiffuseColor,
    "pbrMetalness": inMetalnessUniform,
    "pbrRoughness": inRoughnessUniform,
    "unlit": inUnlitUniform,
    "texTransform": uniTexTrans
};
PBRShader.uniformColorDiffuse = inDiffuseColor; // remove later... backward compat to gltf4 ...
PBRShader.uniformPbrMetalness = inMetalnessUniform; // remove later... backward compat to gltf4 ...
PBRShader.uniformPbrRoughness = inRoughnessUniform; // remove later... backward compat to gltf4 ...

inTexPrefiltered.onChange = updateIBLTexDefines;

inTexAO.onChange =
    inTexRM.onChange =
    inMulAlbedo.onChange =
    inDoubleSided.onChange =
    inLightmapRGBE.onChange =
    inUseNormalMapForCC.onChange =
    inUseClearCoat.onChange =
    inTexClearCoatNormal.onChange =
    inTexAlbedo.onChange =
    inTexNormal.onChange =
    inTexEmission.onChange =
    inTexHeight.onChange =
    inAlphaMode.onChange =
    inToggleNMGR.onChange =
    inTonemapping.onChange =
    inLightmap.onChange =
    inTexThinFilm.onChange =
    inUseOptimizedHeight.onChange =
    inUseVertexColours.onChange =
    inToggleGR.onChange =
    inUseThinFilm.onChange =
    inTexFlip.onChange =
    inLightmapAO.onChange =
    inVertexColourMode.onChange =
    inTexGlitterMask.onChange =
    inUseGlitter.onChange = updateDefines;

inTexAO.onLinkChanged =
    inTexRM.onLinkChanged = () =>
    {
        inRoughnessUniform.setValue(1);
        inMetalnessUniform.setValue(1);
    };

function updateDefines()
{
    PBRShader.toggleDefine("MUL_ALBEDO", inMulAlbedo.get());
    PBRShader.toggleDefine("DOUBLE_SIDED", inDoubleSided.get());
    PBRShader.toggleDefine("USE_OPTIMIZED_HEIGHT", inUseOptimizedHeight.get());
    PBRShader.toggleDefine("USE_CLEAR_COAT", inUseClearCoat.get());
    PBRShader.toggleDefine("USE_NORMAL_MAP_FOR_CC", inUseNormalMapForCC.get());
    PBRShader.toggleDefine("USE_CC_NORMAL_MAP", inTexClearCoatNormal.isLinked());
    PBRShader.toggleDefine("LIGHTMAP_IS_RGBE", inLightmapRGBE.get());
    PBRShader.toggleDefine("LIGHTMAP_IS_AO", inLightmapAO.get());
    PBRShader.toggleDefine("USE_LIGHTMAP", inLightmap.isLinked() || inVertexColourMode.get() === "lightmap");
    PBRShader.toggleDefine("USE_NORMAL_TEX", inTexNormal.isLinked());
    PBRShader.toggleDefine("USE_HEIGHT_TEX", inTexHeight.isLinked());
    PBRShader.toggleDefine("DONT_USE_NMGR", inToggleNMGR.get());
    PBRShader.toggleDefine("DONT_USE_GR", inToggleGR.get());
    PBRShader.toggleDefine("USE_THIN_FILM", inUseThinFilm.get());
    PBRShader.toggleDefine("USE_EMISSION", inTexEmission.get());
    PBRShader.toggleDefine("EMISSION_SRGB", inTexEmission.get() && inTexEmission.get().pixelFormat == "SRGBA 8bit ubyte");
    PBRShader.toggleDefine("USE_THIN_FILM_MAP", inTexThinFilm.get());
    PBRShader.toggleDefine("FLIP_TEX", inTexFlip.get());
    PBRShader.toggleDefine("USE_GLITTER", inUseGlitter.get());

    // VERTEX_COLORS
    PBRShader.toggleDefine("VCOL_COLOUR", inVertexColourMode.get() === "colour");
    PBRShader.toggleDefine("VCOL_AORM", inVertexColourMode.get() === "AORM");
    PBRShader.toggleDefine("VCOL_AO", inVertexColourMode.get() === "AO");
    PBRShader.toggleDefine("VCOL_R", inVertexColourMode.get() === "R");
    PBRShader.toggleDefine("VCOL_M", inVertexColourMode.get() === "M");
    PBRShader.toggleDefine("VCOL_LIGHTMAP", inVertexColourMode.get() === "lightmap");

    // ALBEDO TEX
    PBRShader.toggleDefine("USE_ALBEDO_TEX", inTexAlbedo.get());
    PBRShader.toggleDefine("ALBEDO_SRGB", inTexAlbedo.get() && inTexAlbedo.get().pixelFormat == "SRGBA 8bit ubyte");
    // inDiffuseR.setUiAttribs({ "greyout": inTexAlbedo.isLinked() });
    // inDiffuseG.setUiAttribs({ "greyout": inTexAlbedo.isLinked() });
    // inDiffuseB.setUiAttribs({ "greyout": inTexAlbedo.isLinked() });
    // inDiffuseA.setUiAttribs({ "greyout": inTexAlbedo.isLinked() });

    // AORM
    PBRShader.toggleDefine("USE_RM_TEX", inTexRM.get());
    PBRShader.toggleDefine("USE_AO_TEX", inTexAO.get());
    inRoughness.setUiAttribs({ "greyout": inTexRM.isLinked() });
    inMetalness.setUiAttribs({ "greyout": inTexRM.isLinked() });

    PBRShader.toggleDefine("USE_GLITTER_MASK", inTexGlitterMask.get());

    // lightmaps
    PBRShader.toggleDefine("VERTEX_COLORS", inUseVertexColours.get());

    if (!inUseVertexColours.get())
    {
        PBRShader.toggleDefine("USE_LIGHTMAP", inLightmap.get());
    }
    else
    {
        if (inVertexColourMode.get() === "lightmap")
        {
            PBRShader.define("USE_LIGHTMAP");
        }
    }

    // alpha mode
    PBRShader.toggleDefine("ALPHA_MASKED", inAlphaMode.get() === "Masked");
    PBRShader.toggleDefine("ALPHA_DITHERED", inAlphaMode.get() === "Dithered");
    PBRShader.toggleDefine("ALPHA_BLEND", inAlphaMode.get() === "Blend");

    // tonemapping
    PBRShader.toggleDefine("TONEMAP_None", inTonemapping.get() === "None");
    PBRShader.toggleDefine("TONEMAP_sRGB", inTonemapping.get() === "sRGB");
    PBRShader.toggleDefine("TONEMAP_HejiDawson", inTonemapping.get() === "HejiDawson");
    PBRShader.toggleDefine("TONEMAP_Photographic", inTonemapping.get() === "Photographic");
}

updateDefines();

function setEnvironmentLighting(enabled)
{
    PBRShader.toggleDefine("USE_ENVIRONMENT_LIGHTING", enabled);
}

function updateIBLTexDefines()
{
    inMipLevels.setUiAttribs({ "greyout": !inTexPrefiltered.get() });
}

function updateLightUniforms()
{
    for (let i = 0; i < PBRLightStack.length; i += 1)
    {
        const light = PBRLightStack[i];
        light.isUsed = true;

        lightUniforms[i].position.setValue(light.position);
        lightUniforms[i].color.setValue(light.color);
        lightUniforms[i].specular.setValue(light.specular);

        lightUniforms[i].lightProperties.setValue([
            light.intensity,
            light.attenuation,
            light.falloff,
            light.radius
        ]);

        lightUniforms[i].conePointAt.setValue(light.conePointAt);
        lightUniforms[i].spotProperties.setValue([
            light.cosConeAngle,
            light.cosConeAngleInner,
            light.spotExponent
        ]);

        lightUniforms[i].castLight.setValue(light.castLight);
    }
}

function buildShader()
{
    const vertexShader = attachments.BasicPBR_vert;
    const lightIncludes = attachments.light_includes_frag;
    let fragmentShader = attachments.BasicPBR_frag;

    let fragmentHead = "";
    let fragmentBody = "";

    if (PBRLightStack.length > 0)
    {
        fragmentHead = fragmentHead.concat(lightIncludes);
    }

    for (let i = 0; i < PBRLightStack.length; i += 1)
    {
        const light = PBRLightStack[i];
        const type = light.type;

        fragmentHead = fragmentHead.concat(createLightFragmentHead(i) || "");
        fragmentBody = fragmentBody.concat(createLightFragmentBody(i, light.type) || "");
    }

    fragmentShader = fragmentShader.replace(FRAGMENT_HEAD_REGEX, fragmentHead || "");
    fragmentShader = fragmentShader.replace(FRAGMENT_BODY_REGEX, fragmentBody || "");

    PBRShader.setSource(vertexShader, fragmentShader);
    shaderOut.setRef(PBRShader);

    for (let i = 0; i < PBRLightStack.length; i += 1)
    {
        lightUniforms[i] = null;
        if (!lightUniforms[i])
        {
            lightUniforms[i] = {
                "color": new CGL.Uniform(PBRShader, "3f", "lightOP" + i + ".color", [1, 1, 1]),
                "position": new CGL.Uniform(PBRShader, "3f", "lightOP" + i + ".position", [0, 11, 0]),
                "specular": new CGL.Uniform(PBRShader, "3f", "lightOP" + i + ".specular", [1, 1, 1]),
                "lightProperties": new CGL.Uniform(PBRShader, "4f", "lightOP" + i + ".lightProperties", [1, 1, 1, 1]),

                "conePointAt": new CGL.Uniform(PBRShader, "3f", "lightOP" + i + ".conePointAt", vec3.create()),
                "spotProperties": new CGL.Uniform(PBRShader, "3f", "lightOP" + i + ".spotProperties", [0, 0, 0, 0]),
                "castLight": new CGL.Uniform(PBRShader, "i", "lightOP" + i + ".castLight", 1)

            };
        }
    }
}

function updateLights()
{
    if (cgl.tempData.lightStack)
    {
        let changed = currentLightCount !== cgl.tempData.lightStack.length;

        if (!changed)
        {
            for (let i = 0; i < cgl.tempData.lightStack.length; i++)
            {
                if (PBRLightStack[i] != cgl.tempData.lightStack[i])
                {
                    changed = true;
                    break;
                }
            }
        }

        if (changed)
        {
            PBRLightStack.length = 0;
            for (let i = 0; i < cgl.tempData.lightStack.length; i++)
                PBRLightStack[i] = cgl.tempData.lightStack[i];

            buildShader();

            currentLightCount = cgl.tempData.lightStack.length;
        }
    }
}

function doRender()
{
    if (!PBRShader) buildShader();
    cgl.pushShader(PBRShader);
    let useDefaultLight = false;

    PBRShader.popTextures();

    let numLights = 0;
    if (cgl.tempData.lightStack) numLights = cgl.tempData.lightStack.length;

    if ((!cgl.tempData.pbrEnvStack || cgl.tempData.pbrEnvStack.length == 0) && !inLightmap.isLinked() && numLights == 0)
    {
        useDefaultLight = true;
        op.setUiError("deflight", "Default light is enabled. Please add lights or PBREnvironmentLights to your patch to make this warning disappear.", 0);
    }
    else op.setUiError("deflight", null);

    if (cgl.tempData.pbrEnvStack &&
        cgl.tempData.pbrEnvStack.length > 0 &&
        cgl.tempData.pbrEnvStack[cgl.tempData.pbrEnvStack.length - 1].texIBLLUT.tex &&
        cgl.tempData.pbrEnvStack[cgl.tempData.pbrEnvStack.length - 1].texDiffIrr.tex &&
        cgl.tempData.pbrEnvStack[cgl.tempData.pbrEnvStack.length - 1].texPreFiltered.tex)
    {
        const pbrEnv = cgl.tempData.pbrEnvStack[cgl.tempData.pbrEnvStack.length - 1];

        inIntensity.setValue(pbrEnv.intensity);

        PBRShader.pushTexture(inIBLLUTUniform, pbrEnv.texIBLLUT.tex);
        PBRShader.pushTexture(inIrradianceUniform, pbrEnv.texDiffIrr.tex, cgl.gl.TEXTURE_CUBE_MAP);
        PBRShader.pushTexture(inPrefilteredUniform, pbrEnv.texPreFiltered.tex, cgl.gl.TEXTURE_CUBE_MAP);
        inMipLevelsUniform.setValue(pbrEnv.texPreFilteredMipLevels || 7);

        PBRShader.toggleDefine("USE_PARALLAX_CORRECTION", pbrEnv.UseParallaxCorrection);

        if (pbrEnv.UseParallaxCorrection)
        {
            inPCOrigin.setValue(pbrEnv.PCOrigin);
            inPCboxMin.setValue(pbrEnv.PCboxMin);
            inPCboxMax.setValue(pbrEnv.PCboxMax);
        }

        setEnvironmentLighting(true);
    }
    else
    {
        setEnvironmentLighting(false);
    }

    if (useDefaultLight)
    {
        const iViewMatrix = mat4.create();
        mat4.invert(iViewMatrix, cgl.vMatrix);

        defaultLightStack[0].position = [iViewMatrix[12], iViewMatrix[13], iViewMatrix[14]];
        cgl.tempData.lightStack = defaultLightStack;
    }

    if (inTexIBLLUT.get())
    {
        setEnvironmentLighting(true);
        PBRShader.pushTexture(inIBLLUTUniform, inTexIBLLUT.get().tex);
        inMipLevelsUniform.setValue(inMipLevels.get());
        if (inTexIrradiance.get()) PBRShader.pushTexture(inIrradianceUniform, inTexIrradiance.get().cubemap, cgl.gl.TEXTURE_CUBE_MAP);
        if (inTexPrefiltered.get()) PBRShader.pushTexture(inPrefilteredUniform, inTexPrefiltered.get().cubemap, cgl.gl.TEXTURE_CUBE_MAP);
    }

    if (inTexAlbedo.get()) PBRShader.pushTexture(inAlbedoUniform, inTexAlbedo.get().tex);
    if (inTexAO.get()) PBRShader.pushTexture(inAOUniform, inTexAO.get().tex);
    if (inTexRM.get()) PBRShader.pushTexture(inRMUniform, inTexRM.get().tex);
    if (inTexNormal.get()) PBRShader.pushTexture(inNormalUniform, inTexNormal.get().tex);
    if (inTexEmission.get()) PBRShader.pushTexture(inEmissionUniform, inTexEmission.get().tex);
    if (inTexHeight.get()) PBRShader.pushTexture(inHeightUniform, inTexHeight.get().tex);
    if (inLightmap.get()) PBRShader.pushTexture(inLightmapUniform, inLightmap.get().tex);
    if (inTexClearCoatNormal.get()) PBRShader.pushTexture(inCCNormalUniform, inTexClearCoatNormal.get().tex);
    if (inTexThinFilm.get()) PBRShader.pushTexture(inTexThinFilmUniform, inTexThinFilm.get().tex);
    if (inTexGlitterMask.get()) PBRShader.pushTexture(inTexGlitterMaskUniform, inTexGlitterMask.get().tex);

    updateLights();
    updateLightUniforms();

    outTrigger.trigger();
    cgl.popShader();

    if (useDefaultLight) cgl.tempData.lightStack = [];
}
