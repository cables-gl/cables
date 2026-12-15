const
    render = op.inTrigger("Render"),
    next = op.outTrigger("Next"),
    inStrength = op.inFloat("Strength", 1),
    scrollx = op.inFloat("Scroll X"),
    scrolly = op.inFloat("Scroll Y"),
    scrollz = op.inFloat("Scroll Z"),
    scale = op.inFloat("Scale", 1),
    meth = op.inSwitch("Method", ["Translate", "Scale"], "Translate"),
    mulx = op.inFloat("Mul X", 1),
    muly = op.inFloat("Mul Y", 1),
    mulz = op.inFloat("Mul Z", 1),
    minScale = op.inFloat("Min Scale", 0),
    inWorldSpace = op.inBool("WorldSpace");

const cgl = op.patch.cgl;

let srcBodyVert = ""
    .endl() + "#ifdef INSTANCING"
    .endl() + "   pos=MOD_deform(mMatrix,instMat,pos);"
    .endl() + "#endif"
    .endl() + "#ifndef INSTANCING"
    .endl() + "   pos=MOD_deform(mMatrix,mMatrix,pos);"
    .endl() + "#endif"

    .endl();

const mod = new CGL.ShaderModifier(cgl, op.name, { "opId": op.id });
mod.addModule(
{
    "name": "MODULE_VERTEX_POSITION",
    "srcHeadVert": attachments.perlin_instposition_vert,
    "srcBodyVert": srcBodyVert
});

mod.addUniform("f", "MOD_strength", inStrength);
mod.addUniform("f", "MOD_scrollx", scrollx);
mod.addUniform("f", "MOD_scrolly", scrolly);
mod.addUniform("f", "MOD_scrollz", scrollz);
mod.addUniform("f", "MOD_scale", scale);
mod.addUniform("f", "MOD_minScale", minScale);
mod.addUniform("3f", "MOD_mulAxis", mulx, muly, mulz);

meth.onChange =
    inWorldSpace.onChange = updateDefines;
updateDefines();

function updateDefines()
{
    mod.toggleDefine("MOD_WORLDSPACE", inWorldSpace.get());
    mod.toggleDefine("MOD_METH_TRANSLATE", meth.get() == "Translate");
    mod.toggleDefine("MOD_METH_SCALE", meth.get() == "Scale");
}

render.onTriggered = function ()
{
    mod.bind();
    next.trigger();
    mod.unbind();
};
