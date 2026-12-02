const inSquare = op.inBool("Square", true);

const shaderNode = {
    "type": "function",
    "name": "checkerboard",
    "params": [
        { "type": "vec2", "name": "uv" },
        { "type": "float", "name": "num" },
        { "type": "float", "name": "num y" }
    ],
    "results": [{ "type": "float", "name": "result" }],
    "src": attachments.checkerboard_glsl
};

new CABLES.ShaderGraphOp(this, shaderNode);

inSquare.onChange = () =>
{
    shaderNode.name = inSquare.get() ? "checkerboard" : "checkerboardXY";
    shaderNode.params[2].port.setUiAttribs({ "greyout": inSquare.get() });
    shaderNode.updateGraph();
};
