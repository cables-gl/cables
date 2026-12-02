new CABLES.ShaderGraphOp(this,
{
    "type": "function",
    "name": "posterize",
    "params": [
        { "type": "vec4", "name": "color" },
        { "type": "float", "name": "levels", "value": 2 }
        ],
    "results": [{ "type": "vec4", "name": "result" }],
    "src": attachments.posterize_glsl
});
