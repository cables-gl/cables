const
    inMat = op.inArray("Matrix"),
    inName = op.inString("Name", ""),
    outValue = op.outObject("value");

const unis = new Map();
let uniformBuffer;
let needInit = true;
const defaultName = "uMat" + CABLES.simpleId();

/* minimalcore:start */

inName.setUiAttribs({ "hidePort": true });
updateUi();

/* minimalcore:end */
inMat.onChange = () =>
{
    for (const uni of unis.values()) uni.setValue(inMat.get());
};

inName.onChange = () =>
{
    updateUi();
    unis.clear();
};

function updateUi()
{

    /* minimalcore:start */

    op.setUiAttrib({ "extendTitle": inName.get() });

    /* minimalcore:end */
}

function update(shader, bindings)
{
    const name = inName.get() || defaultName;

    if (!unis.size)
    {
        op.tempData.shaderNode.srcUni = "uniform " + "mat4" + " " + name + ";";
        op.tempData.shaderNode.name = op.tempData.shaderNode.resultVarName = inName.get() || defaultName;

        op.tempData.shaderNode.results[0].type = "mat4";
    }

    if (shader && !unis.has(shader))
    {
        const uni = new CGL.Uniform(shader, "m4", name);
        unis.set(shader, uni);
        uni.setValue(inMat.get());
        // updating the graph recompiles all modules using it, only needed once
        if (unis.size == 1) op.tempData.shaderNode.updateGraph();
    }
}

new CABLES.ShaderGraphOp(this,
    {
        "type": "existingvar",
        "name": inName.get() || defaultName,
        "title": "name",
        "update": update,
        "params": [],
        "results": [{ "type": "mat4", "port": outValue }],
        "resultVarName": inName.get() || defaultName
    });
update();
