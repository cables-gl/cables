const
    tex = op.inObject("texture"),
    sampler = op.inObject("sampler");

new CABLES.ShaderGraphOp(this,
    {
        "type": "function",
        "name": "textureSample",
        "params": [
            { "type": "tex", "port": tex },
            { "type": "sampler", "port": sampler },
            { "type": "vec2", "name": "coord" }
        ],
        "results": [{ "type": "vec4", "port": op.outObject("result") }]

    });

tex.onChange = () =>
{
    const src = CABLES.ShaderGraphProgram.getSourcePort(tex);
    if (src) sampler.attribs.sg = src.op.tempData.shaderNode.resultVarName + "_sampler";
    else console.log("tex not linked");
};
