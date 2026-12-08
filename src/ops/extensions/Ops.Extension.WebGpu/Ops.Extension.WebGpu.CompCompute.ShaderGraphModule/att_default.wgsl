{{HEADER}}

@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) gid : vec3<u32>)
{
    {{MAIN}}
    resultMatrix[gid.x] = value;
}
