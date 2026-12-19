export * from "./cg/index.js";
export * from "./cgl/index.js";
export * from "./cgp/index.js";
export * from "./webaudio/webaudio.js";

declare global {
    type Op = any
    type Port = any
    type Patch = any

    const Op: any
    const Port: any
    const Patch: any
    const CGL: any
    const CGP: any
    const CG: any
    const WEBAUDIO: any
    const Tone: {
        setContext?: (context: AudioContext, ...args: any[]) => void
        Time: new (time: string | number) => unknown
        Frequency: (note: string) => unknown
    }

    interface Window {
        audioContext?: AudioContext
        webkitAudioContext?: typeof AudioContext
        Tone?: typeof Tone
        WEBAUDIO?: any
    }
    const Ammo: any
    const glMatrix: any
    const mat2d: any
    const quat2: any
    const glMatrix: any
    const mat2: any
    const mat2d: any
    const mat3: any
    const mat4: any
    const quat: any
    const quat2: any
    const vec2: any
    const vec3: any
    const vec4: any
}
