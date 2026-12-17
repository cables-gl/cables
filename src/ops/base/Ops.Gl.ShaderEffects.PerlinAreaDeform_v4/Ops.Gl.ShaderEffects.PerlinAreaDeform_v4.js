const
    render = op.inTrigger("render"),
    next = op.outTrigger("trigger"),
    inScale = op.inFloat("Scale", 1),
    inSize = op.inFloat("Size", 1),
    inStrength = op.inFloat("Strength", 1),
    inCalcNormals = op.inBool("Calc Normals", false),
    inFlipNormals = op.inBool("Flip Normals", false),

    inFalloff = op.inFloatSlider("Falloff", 0.5),
    output = op.inDropDown("Output", ["Mul Normal", "Mul Z", "Mul XYZ", , "Mul Norm Y", "Add XYZ", "Add X", "Add Y", "Add Z"], "Add XYZ"),
    inPos = op.inSwitch("Source", ["Pos", "Orig Pos", "Model"], "Pos"),
    // inInstancer = op.inBool("For Instancing", false),
    x = op.inFloat("x"),
    y = op.inFloat("y"),
    z = op.inFloat("z"),
    scrollx = op.inFloat("Scroll X"),
    scrolly = op.inFloat("Scroll Y"),
    scrollz = op.inFloat("Scroll Z");

const cgl = op.patch.cgl;
const mod = new CGL.ShaderModifier(cgl, op.name, { "opId": op.id });

inFlipNormals.onChange =
    inCalcNormals.onChange = updateCalcNormals;
const inWorldSpace = op.inBool("WorldSpace");

const moduleVert = null;
inPos.onChange =
    output.onChange = updateOutput;

const mscaleUni = null;
inWorldSpace.onChange = updateWorldspace;

mod.addModule(
{
    "priority": 6,
    "title": op.name,
    "name": "MODULE_VERTEX_POSITION",
    "srcHeadVert": attachments.perlindeform_vert,
    "srcBodyVert": attachments.perlindeform_body_vert
});

mod.addUniformVert("f", "MOD_size", inSize);
mod.addUniformVert("f", "MOD_strength", inStrength);
mod.addUniformVert("f", "MOD_scale", inScale);

mod.addUniformVert("f", "MOD_scrollx", scrollx);
mod.addUniformVert("f", "MOD_scrolly", scrolly);
mod.addUniformVert("f", "MOD_scrollz", scrollz);

mod.addUniformVert("f", "MOD_x", x);
mod.addUniformVert("f", "MOD_y", y);
mod.addUniformVert("f", "MOD_z", z);
mod.addUniformVert("f", "MOD_fallOff", inFalloff);

mod.addUniformVert("f", "MOD_mScale", 1);

updateOutput();
updateWorldspace();
updateCalcNormals();
// updatePrio();

// function updatePrio()
// {
//     let prio = 0;
//     if (inInstancer.get()) prio = -6;

//     mod.removeModule(op.name);

//     mod.addModule({
//         "priority": prio,
//         "title": op.name,
//         "name": "MODULE_VERTEX_POSITION",
//         "srcHeadVert": attachments.perlindeform_vert,
//         "srcBodyVert": attachments.perlindeform_body_vert
//     });

//     console.log("yeap",prio);
// }

function updateCalcNormals()
{
    mod.toggleDefine("MOD_FLIP_NORMALS", inFlipNormals.get());
    mod.toggleDefine("MOD_CALC_NORMALS", inCalcNormals.get());
}

function updateWorldspace()
{
    mod.toggleDefine("MOD_WORLDSPACE", inWorldSpace.get());
}

function updateOutput()
{
    mod.toggleDefine("POS_ATTR", inPos.get() == "Orig Pos");
    mod.toggleDefine("POS_MMATRIX", inPos.get() == "Model");

    mod.toggleDefine("MOD_METH_MUL_XYZ", output.get() == "Mul XYZ");
    mod.toggleDefine("MOD_METH_ADD_XYZ", output.get() == "Add XYZ");
    mod.toggleDefine("MOD_METH_ADD_Z", output.get() == "Add Z");
    mod.toggleDefine("MOD_METH_MUL_Z", output.get() == "Mul Z");
    mod.toggleDefine("MOD_METH_ADD_Y", output.get() == "Add Y");
    mod.toggleDefine("MOD_METH_ADD_X", output.get() == "Add X");
    mod.toggleDefine("MOD_METH_MULNORM", output.get() == "Mul Normal");
    mod.toggleDefine("MOD_METH_MULNORM_Y", output.get() == "Mul Norm Y");
}

function getScaling(mat)
{
    const m31 = mat[8];
    const m32 = mat[9];
    const m33 = mat[10];
    return Math.hypot(m31, m32, m33);
}

render.onTriggered = function ()
{
    if (!cgl.getShader())
    {
        next.trigger();
        return;
    }

    const modelScale = getScaling(cgl.mMatrix);
    if (mscaleUni) mscaleUni.setValue(modelScale);

    if (CABLES.UI)
    {
        cgl.pushModelMatrix();

        if (cgl.shouldDrawHelpers(op))
        {
            gui.setTransform(op.id, x.get(), y.get(), z.get(), { "icon": "circle-dashed" });

            cgl.pushModelMatrix();
            mat4.translate(cgl.mMatrix, cgl.mMatrix, [x.get(), y.get(), z.get()]);

            // falloff goes inwards: full strength up to size*falloff, zero at size
            CABLES.GL_MARKER.drawSphere(op, inSize.get() * inFalloff.get(), { "outline": true });
            CABLES.GL_MARKER.drawSphere(op, inSize.get(), { "dashed": true });
            cgl.popModelMatrix();
        }

        if (op.isCurrentUiOp())
            gui.setTransformGizmo(
            {
                "posX": x,
                "posY": y,
                "posZ": z
            });

        cgl.popModelMatrix();
    }

    mod.bind();
    next.trigger();
    mod.unbind();
};
