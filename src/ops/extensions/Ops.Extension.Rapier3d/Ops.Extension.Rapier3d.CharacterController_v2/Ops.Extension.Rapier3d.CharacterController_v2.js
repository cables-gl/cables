// https://codesandbox.io/embed/rapier-character-controller-043f02

const
    exec = op.inTrigger("Trigger"),
    reset = op.inTriggerButton("Reset"),
    inPosX = op.inFloat("Position X", -1.5),
    inPosY = op.inFloat("Position Y", 2.32),
    inPosZ = op.inFloat("Position Z", 0),
    inHeight = op.inFloat("Height", 1),
    inWidth = op.inFloat("Width", 0.2),
    inMass = op.inFloat("Mass", 1),
    inVecX = op.inFloat("Vector X"),
    inVecY = op.inFloat("Vector Y", -0.05),
    inVecZ = op.inFloat("Vector Z"),
    next = op.outTrigger("Next"),
    outX = op.outNumber("X"),
    outY = op.outNumber("Y"),
    outZ = op.outNumber("Z"),
    outCollider = op.outArray("Collider");

let characterController = null;
let world = null;
let rigidBody = null;
let collider = null;
let needsSetup = true;
op.onDelete = remove;

inWidth.onChange =
    inMass.onChange =
    inHeight.onChange =
    inPosX.onChange =
    inPosY.onChange =
    inPosZ.onChange =
    reset.onTriggered = () =>
    {
        needsSetup = true;
    };

exec.onTriggered = () =>
{
    const cworld = op.patch.frameStore.rapier.world;
    if (world != cworld)
    {
        characterController = null;
        rigidBody = null;
        collider = null;
        needsSetup = true;
    }
    if (!cworld) return;

    world = cworld;

    if (needsSetup)
    {
        remove();
        const colliderDesc = RAPIER.ColliderDesc.capsule(inHeight.get(), inWidth.get());
        const rigidBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(inPosX.get(), inPosY.get(), inPosZ.get());
        rigidBody = world.createRigidBody(rigidBodyDesc);

        colliderDesc.setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL);
        colliderDesc.setFriction(0.1);
        collider = world.createCollider(colliderDesc, rigidBody);
        outCollider.setRef([collider]);

        characterController = world.createCharacterController(0.01);
        characterController.setCharacterMass(inMass.get());
        characterController.setUp({ "x": 0.0, "y": 1.0, "z": 0.0 }); // Up vector

        // Don’t allow climbing slopes larger than 45 degrees.
        characterController.setMaxSlopeClimbAngle(90 * Math.PI / 180);
        // Automatically slide down on slopes smaller than 30 degrees.
        characterController.setMinSlopeSlideAngle(10 * Math.PI / 180);

        characterController.enableAutostep(20.9, 0.1, true);

        characterController.enableSnapToGround(0.3);
        characterController.setApplyImpulsesToDynamicBodies(true);

        needsSetup = false;
    }

    const pos = rigidBody.translation();
    outX.set(pos.x);
    outY.set(pos.y);
    outZ.set(pos.z);

    if (CABLES.UI)
        gui.setTransform(op.id, pos.x, pos.y, pos.z, { "text": op.uiAttribs.comment || "character", "icon": "globe" });

    // the vector is applied once per simulation step, so the speed does not depend on the frame rate
    const preStep = op.patch.frameStore.rapier.preStep;
    if (preStep) preStep.push(move);
    else move();

    next.trigger();
};

function move()
{
    if (!rigidBody) return;
    const movement = { "x": inVecX.get(), "y": inVecY.get(), "z": inVecZ.get() };
    characterController.computeColliderMovement(collider, movement, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);

    const corrected = characterController.computedMovement();
    const pos = rigidBody.translation();
    rigidBody.setNextKinematicTranslation({ "x": pos.x + corrected.x, "y": pos.y + corrected.y, "z": pos.z + corrected.z });
}

function remove()
{
    if (world && characterController) world.removeCharacterController(characterController);
    if (world && rigidBody) world.removeRigidBody(rigidBody); // also removes its collider
    characterController = null;
    rigidBody = null;
    collider = null;
}
