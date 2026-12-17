const
    render = op.inTrigger("render"),
    inSize = op.inFloat("Size", 1),
    inSrc = op.inSwitch("Source", ["Vertex position", "Object position"], "Vertex position"),
    inAxis = op.inSwitch("Axis", ["X", "Y", "Z"], "Z"),
    inStrength = op.inFloat("Strength", 1),
    inSmooth = op.inBool("Smooth", true),
    x = op.inFloat("x"),
    y = op.inFloat("y"),
    z = op.inFloat("z"),
    next = op.outTrigger("trigger");

const cgl = op.patch.cgl;
const srcBodyVert = ""
    .endl() + "pos=MOD_scaler(pos,MOD_invParentMatrix*mMatrix,norm);"
    .endl();

const mod = new CGL.ShaderModifier(cgl, op.name, { "opId": op.id });

mod.addModule(
{
    "priority": 2,
    "title": "vert" + op.name,
    "name": "MODULE_VERTEX_POSITION",
    "srcHeadVert": attachments.area_rotate_vert,
    "srcBodyVert": srcBodyVert
});

const invParentMatrix = mat4.create();
mod.addUniformVert("m4", "MOD_invParentMatrix", invParentMatrix);
mod.addUniform("f", "MOD_x", x);
mod.addUniform("f", "MOD_y", y);
mod.addUniform("f", "MOD_z", z);

mod.addUniform("f", "MOD_size", inSize);
mod.addUniform("f", "MOD_strength", inStrength);
mod.addUniform("b", "MOD_smooth", inSmooth);

inAxis.onChange =
    inSrc.onChange = updateDefines;
updateDefines();

function updateDefines()
{
    mod.toggleDefine("MOD_AXIS_X", inAxis.get() == "X");
    mod.toggleDefine("MOD_AXIS_Y", inAxis.get() == "Y");
    mod.toggleDefine("MOD_AXIS_Z", inAxis.get() == "Z");
    mod.toggleDefine("MOD_OBJECT_POS", inSrc.get() == "Object position");
}

render.onTriggered = function ()
{
    if (!cgl.getShader())
    {
        next.trigger();
        return;
    }

    if (op.isCurrentUiOp()) gui.setTransformGizmo({ "posX": x, "posY": y, "posZ": z });

    if (cgl.shouldDrawHelpers(op))
    {
        gui.setTransform(op.id, x.get(), y.get(), z.get(), { "icon": "circle-dashed" });

        cgl.pushModelMatrix();
        mat4.translate(cgl.mMatrix, cgl.mMatrix, [x.get(), y.get(), z.get()]);
        CABLES.GL_MARKER.drawSphere(op, inSize.get(), { "outline": true });
        cgl.popModelMatrix();
    }

    mat4.invert(invParentMatrix, cgl.mMatrix);

    mod.bind();
    mod.setUniformValue("MOD_invParentMatrix", invParentMatrix);
    next.trigger();
    mod.unbind();
};
