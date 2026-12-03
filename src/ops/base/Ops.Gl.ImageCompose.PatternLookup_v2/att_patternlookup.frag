IN vec2 texCoord;
UNI sampler2D tex;
UNI sampler2D atlasTex;
UNI float amount;
UNI float parts;
UNI float columns;
UNI float invert;
UNI float flipY;
UNI float inset;
UNI float aspect;
UNI float cellAspect;
UNI float crossfade;

{{CGL.BLENDMODES}}

float lum(vec3 c)
{
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main()
{
    vec4 base = texture(tex, texCoord);

    float cols = max(1.0, columns);
    float cellW = 1.0 / cols;
    float rows = max(1.0, round(cellAspect * cols / max(0.0001, aspect)));
    float cellH = 1.0 / rows;
    vec2 cell = vec2(cellW, cellH);

    vec2 cellIndex = floor(texCoord / cell);
    vec2 local = fract(texCoord / cell);

    vec2 center = clamp((cellIndex + 0.5) * cell, 0.0, 1.0);
    float l = lum(texture(tex, center).rgb);
    l = mix(l, 1.0 - l, invert);

    float p = max(1.0, parts);
    float v = inset + local.y * (1.0 - 2.0 * inset);
    v = mix(v, 1.0 - v, flipY);

    float pos = l * (p - 1.0);
    float i0 = clamp(floor(pos + 0.5), 0.0, p - 1.0);
    float f = 0.0;
    vec4 newCol;

    if (crossfade > 0.5)
    {
        i0 = clamp(floor(pos), 0.0, p - 1.0);
        float i1 = clamp(i0 + 1.0, 0.0, p - 1.0);
        f = clamp(pos - i0, 0.0, 1.0);

        vec2 uv0 = vec2((i0 + inset + local.x * (1.0 - 2.0 * inset)) / p, v);
        vec2 uv1 = vec2((i1 + inset + local.x * (1.0 - 2.0 * inset)) / p, v);
        vec4 c0 = textureLod(atlasTex, uv0, 0.0);
        vec4 c1 = textureLod(atlasTex, uv1, 0.0);
        newCol = mix(c0, c1, f);
    }
    else
    {
        vec2 uv = vec2((i0 + inset + local.x * (1.0 - 2.0 * inset)) / p, v);
        newCol = textureLod(atlasTex, uv, 0.0);
    }

    outColor = cgl_blend(base, newCol, amount);
}