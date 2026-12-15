const
    render = op.inTrigger("render"),
    blendMode = CGL.TextureEffect.AddBlendSelect(op, "Blend Mode", "normal"),
    amount = op.inFloatSlider("Amount", 1),
    x = op.inFloat("Width", 20),
    y = op.inFloat("Height", 20),
    mul = op.inFloat("Mul", 1),
    offsetX = op.inFloat("offset X", 0),
    offsetY = op.inFloat("offset Y", 0),
    time = op.inFloat("Time", 1),
    greyscale = op.inBool("Greyscale", true),
    trigger = op.outTrigger("trigger");

const cgl = op.patch.cgl;
const shader = new CGL.Shader(cgl, op.name, op);

shader.setSource(shader.getDefaultVertexShader(), attachments.plasma_frag);
shader.define("GREY");

const
    uniX = new CGL.Uniform(shader, "f", "w", x),
    uniY = new CGL.Uniform(shader, "f", "h", y),
    uniTime = new CGL.Uniform(shader, "f", "time", time),
    uniMul = new CGL.Uniform(shader, "f", "mul", mul),
    unioffsetX = new CGL.Uniform(shader, "f", "offsetX", offsetX),
    unioffsetY = new CGL.Uniform(shader, "f", "offsetY", offsetY),
    textureUniform = new CGL.Uniform(shader, "t", "tex", 0),
    amountUniform = new CGL.Uniform(shader, "f", "amount", amount);

greyscale.onChange = function ()
{
    if (greyscale.get()) shader.define("GREY");
    else shader.removeDefine("GREY");
};

CGL.TextureEffect.setupBlending(op, shader, blendMode, amount);

render.onTriggered = function ()
{
    if (!CGL.TextureEffect.checkOpInEffect(op)) return;

    cgl.pushShader(shader);
    cgl.currentTextureEffect.bind();

    cgl.setTexture(0, cgl.currentTextureEffect.getCurrentSourceTexture().tex);

    cgl.currentTextureEffect.finish();
    cgl.popShader();

    trigger.trigger();
};
