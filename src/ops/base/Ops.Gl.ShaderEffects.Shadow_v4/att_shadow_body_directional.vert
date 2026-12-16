// VERTEX BODY type: DIRECTIONAL count: {{LIGHT_INDEX}}
#ifdef RECEIVE_SHADOW
    #ifdef HAS_SHADOW_MAP_{{LIGHT_INDEX}}
        MOD_modelPos{{LIGHT_INDEX}} = mMatrix*pos;
        MOD_worldNormal{{LIGHT_INDEX}} = normalize((mMatrix * vec4(norm, 0.)).xyz);
        MOD_shadowCoord{{LIGHT_INDEX}} = MOD_lightMatrix{{LIGHT_INDEX}} * (MOD_modelPos{{LIGHT_INDEX}} + vec4(MOD_worldNormal{{LIGHT_INDEX}}, 0.) * MOD_normalOffset{{LIGHT_INDEX}});
    #endif
#endif
