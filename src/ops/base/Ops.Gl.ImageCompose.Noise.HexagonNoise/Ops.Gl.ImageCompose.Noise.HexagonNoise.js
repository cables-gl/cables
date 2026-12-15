const
    render = op.inTrigger("Render"),
    blendMode = CGL.TextureEffect.AddBlendSelect(op, "Blend Mode", "normal"),
    amount = op.inFloatSlider("Amount", 1),
    inLoop = op.inBool("Loop", false),
    inRGB = op.inBool("RGB", false),
    minValue = op.inFloat("Minimum value", 0),
    maxValue = op.inFloat("Maximum value", 1),
    scale = op.inFloat("Scale", 2),
    inAsp = op.inBool("Aspect", false),
    orientation = op.inBool("Orientation", false),
    addX = op.inFloat("X", 0),
    addY = op.inFloat("Y", 0),
    addZ = op.inFloat("Z", 0),
    seed2 = op.inFloat("Seed", 0),
    trigger = op.outTrigger("Next");

op.setPortGroup("Look", [inRGB, inLoop, minValue, maxValue]);
op.setPortGroup("Position", [addX, addY, addZ]);
op.setPortGroup("Position", [addX, addY, addZ]);
op.setPortGroup("", [scale, inAsp, orientation]);

const cgl = op.patch.cgl;
const shader = new CGL.Shader(cgl, op.name, op);
shader.setSource(shader.getDefaultVertexShader(), attachments.hexnoise_frag);

const
    amountUniform = new CGL.Uniform(shader, "f", "amount", amount),
    timeUniform = new CGL.Uniform(shader, "f", "time", 1.0),
    textureUniform = new CGL.Uniform(shader, "t", "tex", 0),
    uni_scale = new CGL.Uniform(shader, "f", "scale", scale),
    uni_addX = new CGL.Uniform(shader, "f", "addX", addX),
    uni_addY = new CGL.Uniform(shader, "f", "addY", addY),
    uni_addZ = new CGL.Uniform(shader, "f", "addZ", addZ),
    uni_seed = new CGL.Uniform(shader, "f", "seed2", seed2),
    uni_minValue = new CGL.Uniform(shader, "f", "minIn", minValue),
    uni_maxValue = new CGL.Uniform(shader, "f", "maxIn", maxValue),
    uni_asp = new CGL.Uniform(shader, "f", "aspect", 1);

inLoop.onChange =
    inRGB.onChange =
    inAsp.onChange =
    orientation.onChange = updateDefines;

function updateDefines()
{
    shader.toggleDefine("FLIP", orientation.get());
    shader.toggleDefine("RGB", inRGB.get());
    shader.toggleDefine("LOOP", inLoop.get());
    shader.toggleDefine("ASPECT", inAsp.get());
}

CGL.TextureEffect.setupBlending(op, shader, blendMode, amount);

render.onTriggered = function ()
{
    if (!CGL.TextureEffect.checkOpInEffect(op)) return;

    cgl.pushShader(shader);
    cgl.currentTextureEffect.bind();

    cgl.setTexture(0, cgl.currentTextureEffect.getCurrentSourceTexture().tex);

    cgl.currentTextureEffect.finish();
    cgl.popShader();

    uni_asp.setValue(cgl.currentTextureEffect.getWidth() / cgl.currentTextureEffect.getHeight());

    trigger.trigger();
};
