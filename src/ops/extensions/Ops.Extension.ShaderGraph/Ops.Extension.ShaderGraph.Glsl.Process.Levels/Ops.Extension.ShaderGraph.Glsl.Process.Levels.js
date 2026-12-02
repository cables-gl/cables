new CABLES.ShaderGraphOp(this,
{
    "type": "function",
    "name": "levels",
    "params": [
        { "type": "vec4", "name": "color" },
        { "type": "float", "name": "exposure" },
        { "type": "float", "name": "contrast" },
        { "type": "float", "name": "highlights" },
        { "type": "float", "name": "shadows" },
        { "type": "float", "name": "whites" },
        { "type": "float", "name": "blacks" }
        ],
    "results": [{ "type": "vec4", "name": "result" }],
    "src": attachments.levels_glsl
});
