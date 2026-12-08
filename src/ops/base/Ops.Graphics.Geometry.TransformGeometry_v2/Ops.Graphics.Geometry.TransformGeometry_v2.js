const
    geometry = op.inObject("Geometry", null, "geometry"),
    transX = op.inFloat("Translate X"),
    transY = op.inFloat("Translate Y"),
    transZ = op.inFloat("Translate Z"),
    scaleX = op.inFloatSlider("Scale X", 1),
    scaleY = op.inFloatSlider("Scale Y", 1),
    scaleZ = op.inFloatSlider("Scale Z", 1),
    rotX = op.inFloat("Rotation X"),
    rotY = op.inFloat("Rotation Y"),
    rotZ = op.inFloat("Rotation Z"),
    outGeom = op.outObject("Result", null, "geometry");

transX.onChange =
    transY.onChange =
    transZ.onChange =
    scaleX.onChange =
    scaleY.onChange =
    scaleZ.onChange =
    rotX.onChange =
    rotY.onChange =
    rotZ.onChange =
    geometry.onChange = update;

const rotVec = vec3.create();
const emptyVec = vec3.create();
const transVec = vec3.create();
const centerVec = vec3.create();

function rotateDirections(arr)
{
    for (let i = 0; i < arr.length; i += 3)
    {
        vec3.set(rotVec, arr[i + 0], arr[i + 1], arr[i + 2]);

        vec3.rotateZ(rotVec, rotVec, emptyVec, rotZ.get() * CGL.DEG2RAD);
        vec3.rotateY(rotVec, rotVec, emptyVec, rotY.get() * CGL.DEG2RAD);
        vec3.rotateX(rotVec, rotVec, emptyVec, rotX.get() * CGL.DEG2RAD);

        arr[i + 0] = rotVec[0];
        arr[i + 1] = rotVec[1];
        arr[i + 2] = rotVec[2];
    }
}

function update()
{
    const oldGeom = geometry.get();
    const i = 0;

    if (oldGeom && oldGeom.copy)
    {
        const geom = oldGeom.copy();

        for (let i = 0; i < geom.vertices.length; i += 3)
        {
            geom.vertices[i + 0] *= scaleX.get();
            geom.vertices[i + 1] *= scaleY.get();
            geom.vertices[i + 2] *= scaleZ.get();

            geom.vertices[i + 0] += transX.get();
            geom.vertices[i + 1] += transY.get();
            geom.vertices[i + 2] += transZ.get();
        }

        for (let i = 0; i < geom.vertices.length; i += 3)
        {
            vec3.set(rotVec,
                geom.vertices[i + 0],
                geom.vertices[i + 1],
                geom.vertices[i + 2]);

            vec3.rotateZ(rotVec, rotVec, transVec, rotZ.get() * CGL.DEG2RAD);
            vec3.rotateY(rotVec, rotVec, transVec, rotY.get() * CGL.DEG2RAD);
            vec3.rotateX(rotVec, rotVec, transVec, rotX.get() * CGL.DEG2RAD);

            geom.vertices[i + 0] = rotVec[0];
            geom.vertices[i + 1] = rotVec[1];
            geom.vertices[i + 2] = rotVec[2];
        }

        rotateDirections(geom.vertexNormals);
        rotateDirections(geom.tangents);
        rotateDirections(geom.biTangents);

        outGeom.setRef(geom);
    }
    else
    {
        outGeom.setRef(null);
    }
}
