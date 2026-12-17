const
    render = op.inTrigger("Render"),
    inArea = op.inDropDown("Area", ["Everywhere", "Sphere", "Box"], "Everywhere"),
    inMethod = op.inDropDown("Method", ["Point", "Direction", "Gravity", "Collision", "Rotate", "Vortex"], "Point"),
    inStrength = op.inFloat("Strength", 1),

    dir_x = op.inFloat("Velocity Dir X", 0),
    dir_y = op.inFloat("Velocity Dir Y", 1),
    dir_z = op.inFloat("Velocity Dir Z", 0),
    inSize = op.inFloat("Size", 1),
    inFalloff = op.inFloat("Falloff", 0.3),
    scale_x = op.inFloat("Size X", 1),
    scale_y = op.inFloat("Size Y", 1),
    scale_z = op.inFloat("Size Z", 1),
    inInvArea = op.inBool("Invert Area", false),
    x = op.inFloat("x", 0),
    y = op.inFloat("y", 0),
    z = op.inFloat("z", 0),
    inTimeStart = op.inFloat("Age Start", 0.0),
    inTimeEnd = op.inFloat("Age End", 1000.0),
    inTimeFade = op.inFloat("Age Fade", 1),
    inTexMultiply = op.inTexture("Multiply"),
    inTexMass = op.inTexture("Gravity Mass"),
    inBounciness = op.inFloat("Boncyness", 0.5),
    inCollisionFade = op.inFloat("Collision fade", 1),
    inRandomDir = op.inFloat("Dir Randomness", 0.5),
    inForceOutwards = op.inFloat("inForceOutwards", 0.5),

    trigger = op.outTrigger("trigger"),
    outTexVel = op.outTexture("Velocity"),
    outTexCollision = op.outTexture("Collision"),
    outTexCollided = op.outTexture("Colided");

const cgl = op.patch.cgl;
const shader = new CGL.Shader(cgl, op.name);
op.setPortGroup("Collision", [inBounciness, inRandomDir, inForceOutwards, inCollisionFade]);
op.setPortGroup("Position", [x, y, z]);
op.setPortGroup("Direction", [dir_z, dir_y, dir_x]);
op.setPortGroup("Area", [inSize, scale_z, scale_y, scale_x, inInvArea, inFalloff]);
op.setPortGroup("Age Activation", [inTimeEnd, inTimeFade, inTimeStart]);
shader.setSource(shader.getDefaultVertexShader(), attachments.copy_frag);

inTexMass.onLinkChanged =
    inTexMultiply.onLinkChanged =
    inInvArea.onChange =
    inMethod.onChange =
    inArea.onChange = updateDefines;

let
    shaderCopyTex = new CGL.Uniform(shader, "t", "tex", 0),
    shaderCopyTex2 = new CGL.Uniform(shader, "t", "texVel", 1),
    textureUniform,
    texposuni, texMuluni, texMassUni, texAbsVel, texLifeProgress,
    uniformMorph, uniform2, uniReset,
    uniAreaPos, uniTimeDiff, uniTime, uniScale, uniDir,
    uniAgeMul, uniCollisionParams, uniformMul, texCollisionFeedback, texCollidedFeedback,
    tcCollision, tcCollided;

let velAreaSys = null;

updateDefines();

/// /////////////////

function createShader()
{
    if (velAreaSys) velAreaSys.dispose();
    velAreaSys = new CGL.CopyTexture(op.patch.cgl, "velocityArea_frag",
        {
            "shader": attachments.velocityarea_frag,
            "vertexShader": CGL.Shader.getDefaultVertexShader(),
            "numRenderBuffers": 4,
            "pixelFormat": cgl.frameStore.particleSys.pixelFormat,
            "filter": CGL.Texture.FILTER_NEAREST
        });

    textureUniform = new CGL.Uniform(velAreaSys.bgShader, "t", "tex", 0),
    texposuni = new CGL.Uniform(velAreaSys.bgShader, "t", "texPos", 1),
    texMuluni = new CGL.Uniform(velAreaSys.bgShader, "t", "texMul", 2),
    texAbsVel = new CGL.Uniform(velAreaSys.bgShader, "t", "texAbsVel", 3),
    texLifeProgress = new CGL.Uniform(velAreaSys.bgShader, "t", "texLifeProgress", 4),
    texMassUni = new CGL.Uniform(velAreaSys.bgShader, "t", "texMass", 5),
    texCollisionFeedback = new CGL.Uniform(velAreaSys.bgShader, "t", "texCollision", 6),
    texCollidedFeedback = new CGL.Uniform(velAreaSys.bgShader, "t", "texCollided", 7),

    uniTime = new CGL.Uniform(velAreaSys.bgShader, "f", "time", 0),
    uniTimeDiff = new CGL.Uniform(velAreaSys.bgShader, "f", "timeDiff", 0),
    new CGL.Uniform(velAreaSys.bgShader, "f", "collisionFade", inCollisionFade),

    uniReset = new CGL.Uniform(velAreaSys.bgShader, "f", "reset", 0),
    uniformMorph = new CGL.Uniform(velAreaSys.bgShader, "f", "strength", inStrength),
    uniform2 = new CGL.Uniform(velAreaSys.bgShader, "f", "falloff", inFalloff),
    uniAreaPos = new CGL.Uniform(velAreaSys.bgShader, "3f", "areaPos", x, y, z),
    uniScale = new CGL.Uniform(velAreaSys.bgShader, "3f", "scale", scale_x, scale_y, scale_z),
    uniDir = new CGL.Uniform(velAreaSys.bgShader, "3f", "direction", dir_x, dir_y, dir_z),
    uniAgeMul = new CGL.Uniform(velAreaSys.bgShader, "3f", "ageMul", inTimeStart, inTimeEnd, inTimeFade),
    uniCollisionParams = new CGL.Uniform(velAreaSys.bgShader, "4f", "collisionParams", inBounciness, inRandomDir, inForceOutwards, inForceOutwards),

    uniformMul = new CGL.Uniform(velAreaSys.bgShader, "f", "size", inSize);

    updateDefines();
}

function updateDefines()
{
    op.setUiAttrib({ "extendTitle": inArea.get() + " / " + inMethod.get() });

    inSize.setUiAttribs({ "greyout": inArea.get() != "Sphere" });
    x.setUiAttribs({ "greyout": inArea.get() == "Everywhere" });
    y.setUiAttribs({ "greyout": inArea.get() == "Everywhere" });
    z.setUiAttribs({ "greyout": inArea.get() == "Everywhere" });
    inFalloff.setUiAttribs({ "greyout": inArea.get() == "Everywhere" });
    inInvArea.setUiAttribs({ "greyout": inArea.get() == "Everywhere" });

    if (velAreaSys)
    {
        velAreaSys.bgShader.toggleDefine("MOD_AREA_SPHERE", inArea.get() == "Sphere");
        velAreaSys.bgShader.toggleDefine("MOD_AREA_BOX", inArea.get() == "Box");
        velAreaSys.bgShader.toggleDefine("MOD_AREA_EVERYWHERE", inArea.get() == "Everywhere");

        velAreaSys.bgShader.toggleDefine("METHOD_POINT", inMethod.get() == "Point");
        velAreaSys.bgShader.toggleDefine("METHOD_DIR", inMethod.get() == "Direction");
        velAreaSys.bgShader.toggleDefine("METHOD_COLLISION", inMethod.get() == "Collision");
        velAreaSys.bgShader.toggleDefine("METHOD_ROTATE", inMethod.get() == "Rotate");
        velAreaSys.bgShader.toggleDefine("METHOD_VORTEX", inMethod.get() == "Vortex");
        velAreaSys.bgShader.toggleDefine("METHOD_GRAVITY", inMethod.get() == "Gravity");

        velAreaSys.bgShader.toggleDefine("HAS_TEX_MASS", inTexMass.isLinked());
        velAreaSys.bgShader.toggleDefine("HAS_TEX_MUL", inTexMultiply.isLinked());
        velAreaSys.bgShader.toggleDefine("INVERT_SHAPE", inInvArea.get());
    }

    scale_x.setUiAttribs({ "greyout": inArea.get() != "Box" });
    scale_y.setUiAttribs({ "greyout": inArea.get() != "Box" });
    scale_z.setUiAttribs({ "greyout": inArea.get() != "Box" });

    dir_x.setUiAttribs({ "greyout": inMethod.get() != "Direction" && inMethod.get() != "Rotate" && inMethod.get() != "Gravity" });
    dir_y.setUiAttribs({ "greyout": inMethod.get() != "Direction" && inMethod.get() != "Rotate" && inMethod.get() != "Gravity" });
    dir_z.setUiAttribs({ "greyout": inMethod.get() != "Direction" && inMethod.get() != "Rotate" && inMethod.get() != "Gravity" });

    if (inMethod.get() == "Gravity")
    {
        dir_x.setUiAttribs({ "title": "Gravity X" });
        dir_y.setUiAttribs({ "title": "Gravity Y" });
        dir_z.setUiAttribs({ "title": "Gravity Z" });
    }
    else
    {
        dir_x.setUiAttribs({ "title": null });
        dir_y.setUiAttribs({ "title": null });
        dir_z.setUiAttribs({ "title": null });
    }

    inBounciness.setUiAttribs({ "greyout": inMethod.get() != "Collision" });
    inRandomDir.setUiAttribs({ "greyout": inMethod.get() != "Collision" });
    inForceOutwards.setUiAttribs({ "greyout": inMethod.get() != "Collision" });
}

render.onTriggered = function ()
{
    if (!CGL.TextureEffect.checkOpInEffect(op)) return;
    if (!cgl.frameStore.particleSys) return;
    if (!velAreaSys) createShader();

    // custom shader -------------------------------------------

    if (CABLES.UI)
    {
        cgl.currentTextureEffect.endEffect();

        if (CABLES.UI) gui.setTransform(op.id, x.get(), y.get(), z.get());

        if (CABLES.GL_MARKER)
        {
            cgl.pushModelMatrix();
            mat4.identity(cgl.mMatrix);

            mat4.translate(cgl.mMatrix, cgl.mMatrix, [x.get(), y.get(), z.get()]);

            if (inArea.get() == "Box")
            {
                CABLES.GL_MARKER.drawCube(op,
                    scale_x.get() * 2,
                    scale_y.get() * 2,
                    scale_z.get() * 2);
                CABLES.GL_MARKER.drawCube(op,
                    scale_x.get() * 2 + inFalloff.get() * 2.0,
                    scale_y.get() * 2 + inFalloff.get() * 2.0,
                    scale_z.get() * 2 + inFalloff.get() * 2.0);
            }
            else if (inArea.get() == "Sphere")
            {
                CABLES.GL_MARKER.drawSphere(op, inSize.get(), { "outline": true });
                CABLES.GL_MARKER.drawSphere(op, inSize.get() + inFalloff.get(), { "dashed": true });
            }

            cgl.popModelMatrix();
        }
        if (op.isCurrentUiOp())
        {
            cgl.pushModelMatrix();

            gui.setTransformGizmo(
                {
                    "posX": x,
                    "posY": y,
                    "posZ": z
                });

            cgl.popModelMatrix();
        }

        cgl.currentTextureEffect.continueEffect();
    }

    velAreaSys.bgShader.popTextures();

    if (!tcCollision)
    {
        tcCollision = new CGL.CopyTexture(op.patch.cgl, "ps_feedback", { "pixelFormat": cgl.frameStore.particleSys.pixelFormat, "filter": CGL.Texture.FILTER_NEAREST });
        outTexCollision.setRef(CGL.Texture.getEmptyTexture(cgl));
    }
    if (cgl.frameStore.particleSys.reset) outTexCollision.setRef(CGL.Texture.getEmptyTexture(cgl));

    if (!tcCollided)
    {
        tcCollided = new CGL.CopyTexture(op.patch.cgl, "ps_collided", { "pixelFormat": cgl.frameStore.particleSys.pixelFormat, "filter": CGL.Texture.FILTER_NEAREST });
        outTexCollided.setRef(CGL.Texture.getEmptyTexture(cgl));
    }
    if (cgl.frameStore.particleSys.reset) outTexCollided.setRef(CGL.Texture.getEmptyTexture(cgl));

    uniTimeDiff.set(cgl.frameStore.particleSys.timeDiff);
    uniTime.set(cgl.frameStore.particleSys.time);

    velAreaSys.bgShader.pushTexture(texCollisionFeedback, tcCollision.copy(outTexCollision.get()));
    velAreaSys.bgShader.pushTexture(texCollidedFeedback, tcCollision.copy(outTexCollided.get()));

    velAreaSys.bgShader.pushTexture(textureUniform, cgl.currentTextureEffect.getCurrentSourceTexture());
    velAreaSys.bgShader.pushTexture(texposuni, cgl.frameStore.particleSys.texPos || CGL.Texture.getEmptyTexture(cgl));
    velAreaSys.bgShader.pushTexture(texMuluni, inTexMultiply.get() || CGL.Texture.getEmptyTexture(cgl));
    velAreaSys.bgShader.pushTexture(texMassUni, inTexMass.get() || CGL.Texture.getEmptyTexture(cgl));

    velAreaSys.bgShader.pushTexture(texAbsVel, cgl.frameStore.particleSys.texAbsVel || CGL.Texture.getEmptyTexture(cgl));
    velAreaSys.bgShader.pushTexture(texLifeProgress, cgl.frameStore.particleSys.texLifeProgress || CGL.Texture.getEmptyTexture(cgl));

    velAreaSys.copy(cgl.frameStore.particleSys.texPos);

    outTexVel.setRef(velAreaSys.fb.getTextureColorNum(0));
    outTexCollision.setRef(velAreaSys.fb.getTextureColorNum(1));
    outTexCollided.setRef(velAreaSys.fb.getTextureColorNum(2));

    uniReset.set(cgl.frameStore.particleSys.reset ? 1 : 0);

    // imagecompose... -------------------------------------------

    if (velAreaSys && velAreaSys.fb)
    {
        cgl.pushShader(shader);
        cgl.currentTextureEffect.bind();
        cgl.setTexture(0, cgl.currentTextureEffect.getCurrentSourceTexture().tex);
        cgl.setTexture(1, velAreaSys.fb.getTextureColorNum(0).tex);

        cgl.currentTextureEffect.finish();
        cgl.popShader();
    }

    trigger.trigger();
};
