new CABLES.ShaderGraphOp(this,
{
    "type": "function",
    "name": "perlinNoise3d",
    "params": [
        { "type": "vec3", "name": "position" },
        { "type": "float", "name": "scale", "value": 20 },
        { "type": "float", "name": "min", "value": 0 },
        { "type": "float", "name": "max", "value": 1 }
        ],
    "results": [{ "type": "float", "name": "result" }],
    "src": attachments.perlin_glsl
});
