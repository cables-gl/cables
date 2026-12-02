float checkerboardXY(vec2 p,float numX,float numY)
{
    vec2 q = p * vec2(numX,numY);
    vec2 w = fwidth(q);
    vec2 i = 2.0 * (abs(fract((q - 0.5 * w) * 0.5) - 0.5) - abs(fract((q + 0.5 * w) * 0.5) - 0.5)) / w;
    return 0.5 - 0.5 * i.x * i.y;
}

float checkerboard(vec2 p,float num,float numY)
{
    // uv change per screen pixel in x and y gives the on-screen aspect of the uv space
    float aspect = length(dFdx(p)) / length(dFdy(p));
    return checkerboardXY(p,num,num * aspect);
}
