

vec4 MOD_scaler(vec4 pos,mat4 modelMatrix,inout vec3 normal)
{
    vec3 forcePos=vec3(MOD_x,MOD_y,MOD_z);

    #ifdef MOD_OBJECT_POS
        vec3 vecToOrigin=modelMatrix[3].xyz-forcePos;
    #endif
    #ifndef MOD_OBJECT_POS
        vec3 vecToOrigin=(modelMatrix*pos).xyz-forcePos;
    #endif

    float dist=abs(length(vecToOrigin));
    float distAlpha = max(0.0, MOD_size - dist);

    if(MOD_smooth) distAlpha=smoothstep(0.0,MOD_size,distAlpha);

    // pos.xyz*=(1.0+(distAlpha*MOD_strength));

    float s=sin(MOD_strength*distAlpha);
    float c=cos(MOD_strength*distAlpha);

    #ifdef MOD_AXIS_X
        mat3 rotation = mat3(
            vec3(1.0, 0.0, 0.0),
            vec3(0.0,   c,   s),
            vec3(0.0,  -s,   c)
        );
    #endif
    #ifdef MOD_AXIS_Y
        mat3 rotation = mat3(
            vec3(  c, 0.0,  -s),
            vec3(0.0, 1.0, 0.0),
            vec3(  s, 0.0,   c)
        );
    #endif
    #ifdef MOD_AXIS_Z
        mat3 rotation = mat3(
            vec3(  c,   s, 0.0),
            vec3( -s,   c, 0.0),
            vec3(0.0, 0.0, 1.0)
        );
    #endif
    pos =vec4(rotation * pos.xyz, 1.0);
    normal=rotation * normal;


    return pos;
}
