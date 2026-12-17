const
    inExec = op.inTrigger("Update"),
    inType = op.inSwitch("Coordinates", ["Screen", "World"], "Screen"),
    inX = op.inFloat("Screen X"),
    inY = op.inFloat("Screen Y"),
    inRay = op.inArray("Ray Points"),
    inExclSensors = op.inBool("Exclude Sensors", false),
    inGroups = op.inString("Hit Groups", ""),
    active = op.inBool("Active", true),
    next = op.outTrigger("next"),

    outHasHit = op.outBoolNum("Has Hit", false),
    outName = op.outString("Hit Body Name", ""),
    outX = op.outNumber("Hit X"),
    outY = op.outNumber("Hit Y"),
    outZ = op.outNumber("Hit Z");

const MAX_DISTANCE = 999;
const cgl = op.patch.cgl;
let world = null;
let didsetCursor = false;
let mat = mat4.create();
let isScreenCoords = true;

let queryGroups;
let groupsChanged = true;

inType.onChange = updateUi;
inExec.onTriggered = update;
inGroups.onChange = () => { groupsChanged = true; };

function updateUi()
{
    inX.setUiAttribs({ "greyout": inType.get() != "Screen" });
    inY.setUiAttribs({ "greyout": inType.get() != "Screen" });
    inRay.setUiAttribs({ "greyout": inType.get() != "World" });
}

function updateQueryGroups(tools)
{
    queryGroups = tools.getQueryGroups(inGroups.get());
    groupsChanged = false;
}

function drawHelpers(origin, dir, result)
{
    if (!cgl.shouldDrawHelpers(op)) return;

    const hit = result && result.collider;
    const end = vec3.scaleAndAdd(vec3.create(), origin, dir, hit ? result.timeOfImpact : MAX_DISTANCE);

    cgl.pushModelMatrix();
    mat4.identity(cgl.mMatrix); // the ray is in world space

    // screen rays start at the camera and would only be a dot
    if (inType.get() == "World") CABLES.GL_MARKER.drawLineSourceDest(op, origin[0], origin[1], origin[2], end[0], end[1], end[2]);

    if (hit)
    {
        mat4.translate(cgl.mMatrix, cgl.mMatrix, end);
        CABLES.GL_MARKER.drawSphere(op, 0.1, { "outline": true });
    }
    cgl.popModelMatrix();
}

function update()
{
    world = op.patch.frameStore.rapier.world;

    if (!world) return;
    if (groupsChanged && op.patch.frameStore.rapier.tools) updateQueryGroups(op.patch.frameStore.rapier.tools);

    if (active.get())
    {
        let ray;
        let origin;
        let dir;

        if (inType.get() == "Screen")
        {
            const x = inX.get();
            const y = inY.get();

            origin = vec3.fromValues(x, y, -1);
            mat4.mul(mat, cgl.pMatrix, cgl.vMatrix);
            mat4.invert(mat, mat);

            vec3.transformMat4(origin, origin, mat);

            // -----------

            const to = vec3.fromValues(x, y, 1);
            mat4.mul(mat, cgl.pMatrix, cgl.vMatrix);
            mat4.invert(mat, mat);

            vec3.transformMat4(to, to, mat);

            dir = vec3.fromValues(
                to[0] - origin[0],
                to[1] - origin[1],
                to[2] - origin[2]);

            vec3.normalize(dir, dir);

            // console.log(origin,to);
            ray = new RAPIER.Ray(new RAPIER.Vector3(origin[0], origin[1], origin[2]), new RAPIER.Vector3(dir[0], dir[1], dir[2]));
        }
        else
        {
            const rayArr = inRay.get();
            if (rayArr)
            {
                origin = [rayArr[0], rayArr[1], rayArr[2]];
                dir = [rayArr[3] - rayArr[0], rayArr[4] - rayArr[1], rayArr[5] - rayArr[2]];

                vec3.normalize(dir, dir);
                ray = new RAPIER.Ray(new RAPIER.Vector3(origin[0], origin[1], origin[2]), new RAPIER.Vector3(dir[0], dir[1], dir[2]));
            }
        }

        if (ray)
        {
            let filterFlags = null;
            if (inExclSensors.get())
                filterFlags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;

            const result = world.castRay(ray, MAX_DISTANCE, true, filterFlags, queryGroups);
            drawHelpers(origin, dir, result);

            if (result && result.collider)
            {
                // console.log("cast result.collider",result.collider.parent().userData.name)
                const parent = result.collider.parent();

                if (parent && parent.userData) outName.set(result.collider.parent().userData.name);
                else outName.set("unknown");

                outX.set(origin[0] + dir[0] * result.timeOfImpact);
                outY.set(origin[1] + dir[1] * result.timeOfImpact);
                outZ.set(origin[2] + dir[2] * result.timeOfImpact);

                // console.log(result)
                outHasHit.set(true);
            }
            else
            {
                outName.set("unknown");
                outHasHit.set(false);
            }
        }
    }

    next.trigger();
}
