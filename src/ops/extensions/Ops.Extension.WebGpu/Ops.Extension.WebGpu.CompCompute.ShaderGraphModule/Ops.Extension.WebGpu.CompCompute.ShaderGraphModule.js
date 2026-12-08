const
    inStage = op.inSwitch("Stage", ["VERTEX", "FRAGMENT", "COMPUTE"], "COMPUTE"),
    inCode = op.inStringEditor("Code", attachments.default_wgsl, "glsl"),
    inCodePre = op.inString("Code Prepend", "", "glsl"),
    inView = op.inTriggerButton("View Code"),
    inGraphNodes = op.inMultiPort2("Graph", CABLES.Port.TYPE_OBJECT),
    debug = op.inBool("Debug comments", false),
    types = op.inBool("Set Type Title", false),
    ids = op.inBool("Show id", false),
    outModule = op.outObject("Module", null, "shadermodule"),
    outCode = op.outString("Final Code", null, "glsl"),
    outCountCompiles = op.outNumber("Count Compiles");

/* minimalcore:start */
inStage.setUiAttribs({ "hidePort": true });
inView.setUiAttribs({ "hidePort": true });

/* minimalcore:end */

const sgp = new CABLES.ShaderGraphProgram(inGraphNodes, new CABLES.LangWgsl());
let compiles = 0;
let shader = null;
let needsUpdate = true;
inStage.onChange = debug.onChange =
    types.onChange = ids.onChange =
    inCode.onChange =
    inCodePre.onChange =
    inGraphNodes.onChange = () =>
    {
        needsUpdate = true;

        /* minimalcore:start */
        op.setUiAttrib({ "extendTitle": inStage.get() });

        /* minimalcore:end */

        op.patch.addOnAnimFrame(op);
        op.onAnimFrame = compile;

        // update();
    };

function compile()
{
    outCountCompiles.set(compiles++);
    sgp.compile({ "showType": types.get(), "debug": debug.get(), "showId": ids.get(), "name": inStage.get() });
    let str = inCode.get();

    /* minimalcore:start */

    op.setUiError("nomain", str.includes("{{MAIN}}") ? null : "no {{MAIN}} found!");
    op.setUiError("noHEADER", str.includes("{{HEADER}}") ? null : "no {{HEADER}} found!");

    /* minimalcore:end */

    str = str.replaceAll("{{MAIN}}", sgp.srcMain);
    str = str.replaceAll("{{HEADER}}", sgp.srcHeader);

    outCode.set(str);
    outModule.setRef({ "src": str, "updateShaderModule": op.updateShaderModule });
    needsUpdate = false;

    op.patch.removeOnAnimFrame(op);
}

op.updateShaderModule = (_shader) =>
{
    shader = _shader;
    const updts = sgp.updateableOps;

    if (updts)
    {
        for (const i in updts)
            updts[i].update(shader);
    }

    if (needsUpdate) compile();

};
