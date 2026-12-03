const render = op.inTrigger("render");
const atlasTex = op.inTexture("Atlas");
const blendMode = CGL.TextureEffect.AddBlendSelect(op, "Blend Mode", "normal");
const amount = op.inFloatSlider("Amount", 1);
const trigger = op.outTrigger("trigger");

const numParts = op.inFloatSlider("Parts", 5, 1, 32, 1);
const columns = op.inFloatSlider("Columns", 80, 4, 512, 1);
const invert = op.inBool("Invert", false);
const flipY = op.inBool("Flip Atlas Y", false);
const inset = op.inFloatSlider("Atlas Inset", 0.02, 0, 0.5, 0.001);
const crossfade = op.inBool("Crossfade", false);

op.setPortGroup("Grid", [numParts, columns, invert, flipY, inset, crossfade]);

const cgl = op.patch.cgl;
const shader = new CGL.Shader(cgl, op.name, op);

op.toWorkPortsNeedToBeLinked(atlasTex);

shader.setSource(shader.getDefaultVertexShader(), attachments.patternlookup_frag);

const textureUniform = new CGL.Uniform(shader, "t", "tex", 0);
const textureAtlasUniform = new CGL.Uniform(shader, "t", "atlasTex", 1);
const amountUniform = new CGL.Uniform(shader, "f", "amount", amount);
const partsUniform = new CGL.Uniform(shader, "f", "parts", numParts);
const columnsUniform = new CGL.Uniform(shader, "f", "columns", columns);
const invertUniform = new CGL.Uniform(shader, "f", "invert", invert);
const flipYUniform = new CGL.Uniform(shader, "f", "flipY", flipY);
const insetUniform = new CGL.Uniform(shader, "f", "inset", inset);
const aspectUniform = new CGL.Uniform(shader, "f", "aspect", 1);
const cellAspectUniform = new CGL.Uniform(shader, "f", "cellAspect", 1);
const crossfadeUniform = new CGL.Uniform(shader, "f", "crossfade", crossfade);

CGL.TextureEffect.setupBlending(op, shader, blendMode, amount);

render.onTriggered = function ()
{
    if (!CGL.TextureEffect.checkOpInEffect(op)) return;

    const atlas = atlasTex.get();

    if (atlas)
    {
        const src = cgl.currentTextureEffect.getCurrentSourceTexture();
        aspectUniform.set(src.width / Math.max(1, src.height));

        const partsVal = Math.max(1, numParts.get());
        cellAspectUniform.set(atlas.width / partsVal / Math.max(1, atlas.height));

        cgl.pushShader(shader);
        cgl.currentTextureEffect.bind();

        cgl.setTexture(0, src.tex);
        cgl.setTexture(1, atlas.tex);

        cgl.currentTextureEffect.finish();
        cgl.popShader();
    }

    trigger.trigger();
};
