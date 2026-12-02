const
    inMat = op.inArray("Matrix"),
    inType = op.inSwitch("Type", ["float", "vec2", "vec4"], "float"),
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

inType.onChange =
    inName.onChange =
    () =>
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
        op.tempData.shaderNode.srcUni = "uniform " + "vec4[99]" + " " + name + ";";
        op.tempData.shaderNode.name = op.tempData.shaderNode.resultVarName = inName.get() || defaultName;
        op.tempData.shaderNode.results[0].type = "array";
    }

    if (shader && !unis.has(shader))
    {
        let t = "f[]";
        if (inType.get() == "vec2") t = "2f[]";
        if (inType.get() == "vec3") t = "3f[]";
        if (inType.get() == "vec4") t = "4f[]";
        const uni = new CGL.Uniform(shader, t, name);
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
        "results": [{ "type": "array", "port": outValue }],
        "resultVarName": inName.get() || defaultName
    });

update();
