const
    inTexture = op.inTexture("texture"),
    inName = op.inString("Name", ""),
    outValue = op.outObject("value");

const unis = new Map();
let uniformBuffer;
const defaultName = "uTex" + CABLES.simpleId();

/* minimalcore:start */

inName.setUiAttribs({ "hidePort": true });
updateUi();

/* minimalcore:end */
// inTexture.onChange = () =>
// {
//     if (uni) uni.setTex;
// };

inName.onChange =
    () =>
    {
        updateUi();

        unis.clear();
        op.tempData.shaderNode.name = op.tempData.shaderNode.resultVarName = inName.get() || defaultName;
    };

function updateUi()
{

    /* minimalcore:start */

    op.setUiAttrib({ "extendTitle": inName.get() });

    outValue.setUiAttribs({ "objType": "sg_texture" });

    /* minimalcore:end */
}

function update(shader, bindings)
{
    const name = inName.get() || defaultName;
    let uni = unis.get(shader);
    if (!unis.size)
    {

        op.tempData.shaderNode.srcUni = "uniform " + "sampler2D" + " " + name + ";";
        op.tempData.shaderNode.name = op.tempData.shaderNode.resultVarName = inName.get() || defaultName;
        op.tempData.shaderNode.results[0].type = "texture";
    }

    if (!uni && shader)
    {
        uni = new CGL.Uniform(shader, "t", name);
        unis.set(shader, uni);

        if (shader && uni && inTexture.get())
        {
            shader.pushTexture(uni, inTexture.get().tex);
        }

        // updating the graph recompiles all modules using it, only needed once
        if (unis.size == 1) op.tempData.shaderNode.updateGraph();
    }
    if (uni && inTexture.get()) shader.pushTexture(uni, inTexture.get().tex);
    else console.log("not possible to push texture");

}

new CABLES.ShaderGraphOp(this,
    {
        "type": "existingvar",
        "name": inName.get() || defaultName,
        "update": update,
        "params": [],
        "results": [{ "type": "texture", "port": outValue }],
        "resultVarName": inName.get() || defaultName
    });
update();
