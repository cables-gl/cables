const
    render = op.inTrigger("render"),
    next = op.outTrigger("trigger"),
    inScale = op.inFloat("Scale", 10),
    inAmount = op.inFloatSlider("Amount", 0.3),
    inBlend = op.inSwitch("Blendmode", ["Sub", "Add", "Mul", "Alpha"], "Sub"),
    inWorldSpace = op.inBool("WorldSpace"),
    r = op.inFloatSlider("r", 1),
    g = op.inFloatSlider("g", 1),
    b = op.inFloatSlider("b", 1),
    x = op.inFloat("x", 0),
    y = op.inFloat("y", 0),
    z = op.inFloat("z", 0),
    inContrast = op.inFloatSlider("Contrast", 1),
    inDetail = op.inFloatSlider("Detail", 0),
    inGradient = op.inTexture("Gradient"),
    inVariation = op.inFloatSlider("Variation", 1),
    inVariationScale = op.inFloat("Variation Scale", 0.3);

r.setUiAttribs({ "colorPick": true });

op.setPortGroup("Color", [r, g, b]);
op.setPortGroup("Position", [x, y, z]);
op.setPortGroup("Color Variation", [inGradient, inVariation, inVariationScale]);
const cgl = op.patch.cgl;

inGradient.onChange =
    inBlend.onChange =
    inWorldSpace.onChange = updateDefines;

const srcHeadVert = ""
    .endl() + "OUT vec4 MOD_pos;"
    .endl();

const srcBodyVert = ""
    .endl() + "#ifndef MOD_WORLDSPACE"
    .endl() + "   MOD_pos=vec4(pos.xyz,1.0);"
    .endl() + "#endif"
    .endl() + "#ifdef MOD_WORLDSPACE"
    .endl() + "   MOD_pos=vec4(pos.xyz,1.0)*mMatrix;"
    .endl() + "#endif"
    .endl();

const srcHeadFrag = attachments.pixelnoise_frag;

const srcBodyFrag = ""
    .endl() + "float MOD_noise = MOD_meshPixelNoise(MOD_pos.xyz*MOD_scale);"
    .endl() + "if (MOD_detail > 0.0) MOD_noise = mix(MOD_noise, MOD_meshPixelNoise(MOD_pos.xyz*MOD_scale*3.0), MOD_detail*0.5);"
    .endl() + "MOD_noise = mix(0.5, MOD_noise, MOD_contrast);"
    .endl() + "vec3 MOD_rndVal = vec3(MOD_r,MOD_g,MOD_b)*MOD_noise*MOD_amount/4.0;"

    // the noise is mostly around 0.5, stretched to use the whole gradient; same x and y works for horizontal and vertical gradients
    .endl() + "#ifdef MOD_GRADIENT"
    .endl() + "   float MOD_gradPos = smoothstep(0.15, 0.85, MOD_meshPixelNoise(MOD_pos.xyz*MOD_scale*MOD_variationScale + 17.3));"
    .endl() + "   MOD_rndVal *= mix(vec3(1.0), texture(MOD_gradient, vec2(MOD_gradPos)).rgb, MOD_variation);"
    .endl() + "#endif"

    .endl() + "#ifdef MOD_BLEND_MUL"
    .endl() + "   col.rgb *= MOD_rndVal;"
    .endl() + "#endif"
    .endl() + "#ifdef MOD_BLEND_SUB"
    .endl() + "   col.rgb -= MOD_rndVal;"
    .endl() + "#endif"
    .endl() + "#ifdef MOD_BLEND_ADD"
    .endl() + "   col.rgb += MOD_rndVal;"
    .endl() + "#endif"
    .endl() + "#ifdef MOD_BLEND_ALPHA"
    .endl() + "   col.a = MOD_rndVal.r;"
    .endl() + "#endif"
    .endl();

const mod = new CGL.ShaderModifier(cgl, op.name, { "opId": op.id });
mod.addModule(
{
    "title": op.name,
    "name": "MODULE_VERTEX_POSITION",
    "srcHeadVert": srcHeadVert,
    "srcBodyVert": srcBodyVert
});

mod.addModule(
{
    "title": op.name,
    "name": "MODULE_COLOR",
    "srcHeadFrag": attachments.pixelnoise_frag,
    "srcBodyFrag": srcBodyFrag
});

mod.addUniformFrag("f", "MOD_scale", inScale);
mod.addUniformFrag("f", "MOD_amount", inAmount);
mod.addUniformFrag("f", "MOD_r", r);
mod.addUniformFrag("f", "MOD_g", g);
mod.addUniformFrag("f", "MOD_b", b);
mod.addUniformFrag("f", "MOD_x", x);
mod.addUniformFrag("f", "MOD_y", y);
mod.addUniformFrag("f", "MOD_z", z);
mod.addUniformFrag("f", "MOD_contrast", inContrast);
mod.addUniformFrag("f", "MOD_detail", inDetail);
mod.addUniformFrag("t", "MOD_gradient");
mod.addUniformFrag("f", "MOD_variation", inVariation);
mod.addUniformFrag("f", "MOD_variationScale", inVariationScale);
updateDefines();

function updateDefines()
{
    mod.toggleDefine("MOD_WORLDSPACE", inWorldSpace.get());
    mod.toggleDefine("MOD_GRADIENT", !!inGradient.get());

    mod.toggleDefine("MOD_BLEND_ALPHA", inBlend.get() == "Alpha");
    mod.toggleDefine("MOD_BLEND_ADD", inBlend.get() == "Add");
    mod.toggleDefine("MOD_BLEND_SUB", inBlend.get() == "Sub");
    mod.toggleDefine("MOD_BLEND_MUL", inBlend.get() == "Mul");
}

render.onTriggered = function ()
{
    if (inGradient.get()) mod.pushTexture("MOD_gradient", inGradient.get().tex);
    mod.bind();
    next.trigger();
    mod.unbind();
};
