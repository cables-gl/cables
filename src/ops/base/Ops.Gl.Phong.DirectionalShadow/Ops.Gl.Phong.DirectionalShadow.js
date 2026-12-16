const cgl = op.patch.cgl;

const inTrigger = op.inTrigger("Trigger In");

const inDirX = op.inFloat("Direction X", 0.5);
const inDirY = op.inFloat("Direction Y", 8);
const inDirZ = op.inFloat("Direction Z", 0.5);
op.setPortGroup("Direction", [inDirX, inDirY, inDirZ]);

const inTargetX = op.inFloat("Target X", 0);
const inTargetY = op.inFloat("Target Y", 0);
const inTargetZ = op.inFloat("Target Z", 0);
op.setPortGroup("Target", [inTargetX, inTargetY, inTargetZ]);

const inSize = op.inFloat("Size", 20);
const inDepth = op.inFloat("Depth", 100);
const inMapSize = op.inSwitch("Map Size", [256, 512, 1024, 2048, 4096], 2048);
const inShadowStrength = op.inFloatSlider("Shadow Strength", 0.7);
const inPolygonOffset = op.inInt("Polygon Offset", 0);
const inNormalOffset = op.inFloatSlider("Normal Offset", 0);
const inBlur = op.inFloatSlider("Blur Amount", 0);
const inRenderMapActive = op.inBool("Rendering Active", true);
op.setPortGroup("Shadow Map Settings", [inSize, inDepth, inMapSize, inShadowStrength, inPolygonOffset, inNormalOffset, inBlur, inRenderMapActive]);

const outTrigger = op.outTrigger("Trigger Out");
const outTexture = op.outTexture("Shadow Map");

const target = [0, 0, 0];

const shadowLight = new CGL.Light(cgl,
{
    "type": "directional",
    "position": [0, 1, 0],
    "castShadow": true,
    "shadowTarget": target,
});
shadowLight.castLight = false;

let needsFramebuffer = true;
let needsUpdate = true;

inMapSize.onChange = () => { needsFramebuffer = true; };

inDirX.onChange = inDirY.onChange = inDirZ.onChange =
    inSize.onChange = inDepth.onChange =
    inShadowStrength.onChange = inNormalOffset.onChange = () => { needsUpdate = true; };

function createFramebuffer()
{
    const mapSize = Number(inMapSize.get());
    shadowLight.createFramebuffer(mapSize, mapSize, {});
    shadowLight.createShadowMapShader();
    shadowLight.createBlurEffect({});
    shadowLight.createBlurShader();
    needsFramebuffer = false;
    needsUpdate = true;
}

function updateLight()
{
    const depth = Math.max(0, inDepth.get());
    const direction = [inDirX.get(), inDirY.get(), inDirZ.get()];
    const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
    const distance = depth / 2;

    shadowLight.position = [
        direction[0] / length * distance,
        direction[1] / length * distance,
        direction[2] / length * distance
    ];
    shadowLight.updateProjectionMatrix(inSize.get(), 0, depth, null);
    shadowLight.normalOffset = inNormalOffset.get();
    shadowLight.shadowStrength = inShadowStrength.get();
    needsUpdate = false;
}

const arrowMatrix = mat4.create();

function drawHelpers()
{
    if (!cgl.shouldDrawHelpers(op)) return;

    const direction = [inDirX.get(), inDirY.get(), inDirZ.get()];
    const isVertical = direction[0] == 0 && direction[2] == 0;

    if (op.isCurrentUiOp()) gui.setTransformGizmo({ "posX": inTargetX, "posY": inTargetY, "posZ": inTargetZ }, 1);

    // the direction is relative to the target
    cgl.pushModelMatrix();
    mat4.translate(cgl.mMatrix, cgl.mMatrix, target);

    gui.setTransform(op.id, direction[0], direction[1], direction[2], { "icon": "lightbulb" });
    if (op.isCurrentUiOp()) gui.setTransformGizmo({ "posX": inDirX, "posY": inDirY, "posZ": inDirZ });

    mat4.targetTo(arrowMatrix, direction, [0, 0, 0], isVertical ? [0, 0, 1] : [0, 1, 0]);
    mat4.multiply(cgl.mMatrix, cgl.mMatrix, arrowMatrix);

    // the arrow mesh points down, targetTo aims along -z
    CABLES.GL_MARKER.drawArrow(op, vec3.length(direction), 90);
    cgl.popModelMatrix();

    if (op.isCurrentUiOp() && shadowLight.shadowViewProjMatrix) CABLES.GL_MARKER.drawFrustum(op, shadowLight.shadowViewProjMatrix);
}

inTrigger.onTriggered = () =>
{
    if (needsFramebuffer)
    {
        if (cgl.tempData.shadowPass) return;
        createFramebuffer();
    }
    if (needsUpdate) updateLight();

    target[0] = inTargetX.get();
    target[1] = inTargetY.get();
    target[2] = inTargetZ.get();

    drawHelpers();

    if (!cgl.tempData.lightStack) cgl.tempData.lightStack = [];
    cgl.tempData.lightStack.push(shadowLight);

    const blurAmount = 1.5 * inBlur.get() / Number(inMapSize.get());
    if (inRenderMapActive.get()) shadowLight.renderPasses(inPolygonOffset.get(), blurAmount, () => { outTrigger.trigger(); });
    shadowLight.blurAmount = inBlur.get();
    outTexture.setRef(shadowLight.getShadowMapDepth());

    outTrigger.trigger();
    cgl.tempData.lightStack.pop();
};
