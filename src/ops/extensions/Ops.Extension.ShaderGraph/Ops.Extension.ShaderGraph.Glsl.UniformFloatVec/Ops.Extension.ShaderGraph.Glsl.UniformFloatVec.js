const
    inType = op.inSwitch("Type", ["float", "vec2", "vec3", "vec4"], "vec4"),
    inX = op.inFloat("X"),
    inY = op.inFloat("Y"),
    inZ = op.inFloat("Z"),
    inW = op.inFloat("W", 1),
    inName = op.inString("Name", "");

const outValue = op.outObject("value");

const unis = new Map();
let uniformBuffer;
const uniformArray = new Float32Array([0, 0, 0, 0]);
const defaultName = "uF" + CABLES.simpleId();

/* minimalcore:start */

inName.setUiAttribs({ "hidePort": true });
inX.setUiAttribs({ "colorPick": false });
inType.setUiAttribs({ "hidePort": true });
updateUi();

/* minimalcore:end */

inName.onChange =
    inType.onChange = () =>
    {
        updateUi();

        unis.clear();
        updateShaderNode();
    };

function updateUi()
{

    /* minimalcore:start */

    op.setUiAttrib({ "extendTitle": inType.get() + " " + inName.get() });

    inY.setUiAttribs({ "greyout": !inType.get().startsWith("vec") });
    inZ.setUiAttribs({ "greyout": !(inType.get() == "vec4" || inType.get() == "vec3") });
    inW.setUiAttribs({ "greyout": inType.get() != "vec4" });

    inX.setUiAttribs({ "colorPick": inType.get() == "vec4" });

    /* minimalcore:end */
}

function updateShaderNode()
{
    const name = inName.get() || defaultName;
    op.tempData.shaderNode.srcUni = "uniform " + inType.get() + " " + name + ";";
    op.tempData.shaderNode.name = op.tempData.shaderNode.resultVarName = name;
    op.tempData.shaderNode.setResultType(inType.get());
}

function update(shader, bindings)
{
    const name = inName.get() || defaultName;
    // const mgpu = op.patch.frameStore.mgpu;
    if (shader && !unis.has(shader))
    {
        let uniType = "f";
        if (inType.get() == "vec4") uniType = "4f";
        if (inType.get() == "vec3") uniType = "3f";
        if (inType.get() == "vec2") uniType = "2f";
        if (uniType == "f") unis.set(shader, new CGL.Uniform(shader, uniType, name, inX)); // why needed, bug in cgl_uniform
        else unis.set(shader, new CGL.Uniform(shader, uniType, name, inX, inY, inZ, inW));

        // updating the graph recompiles all modules using it, only needed once
        if (unis.size == 1) op.tempData.shaderNode.setResultType(inType.get());
    }

}

new CABLES.ShaderGraphOp(this,
    {
        "type": "existingvar",
        "name": inName.get() || defaultName,
        "title": "name",
        "update": update,
        "params": [],
        "results": [{ "type": "vec4", "port": outValue }],
        "resultVarName": inName.get() || defaultName
    });
updateShaderNode();
