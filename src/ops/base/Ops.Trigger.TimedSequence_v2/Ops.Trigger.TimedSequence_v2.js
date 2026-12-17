const exe = op.inTrigger("exe");
const current = op.inInt("current", 0);
const overwriteTime = op.inBool("overwriteTime");
const ignoreInSubPatch = op.inBool("ignoreInSubPatch", false);
const triggerAlways = op.outTrigger("triggerAlways");
const outNames = op.outArray("Names", []);
const currentKeyTime = op.outNumber("currentKeyTime");
const outCurrent = op.outNumber("Current");
const outTriggers = op.outMultiPort2("trigger ", CABLES.Port.TYPE_FUNCTION, null, 4);

outTriggers.on(CABLES.Port.EVENT_LINK_CHANGED, updateNames);
op.onLoaded = updateNames;
exe.onTriggered = doTrigger;

function updateNames()
{
    const triggers = outTriggers.get();
    const names = [];
    for (let i = 0; i < triggers.length; i++)
        if (triggers[i].isLinked()) names.push(triggers[i].links[0].getOtherPort(triggers[i]).op.uiAttribs.title);
        else names.push("none");

    outNames.setRef(names);
}

function doTrigger(_time)
{
    const triggers = outTriggers.get();
    let spl = 0;
    const outIndex = Math.round(current.get() - 0.5);

    if (current.anim)
    {
        let time = _time;
        if (_time === undefined) time = current.op.patch.timer.getTime();
        let key = current.anim.getKey(time);

        let timeOff = 0;
        if (key) timeOff = key.time;

        currentKeyTime.set(time - timeOff);

        if (current.isAnimated())
        {
            if (overwriteTime.get())
            {
                current.op.patch.timer.overwriteTime = currentKeyTime.get(); // todo  why current ? why  not self ?
            }
        }
    }

    if (op.patch.gui && ignoreInSubPatch.get())
    {
        for (let i = 0; i < triggers.length; i++)
        {
            for (spl = 0; spl < triggers[i].links.length; spl++)
            {
                if (triggers[i].links[spl])
                {
                    if (triggers[i].links[spl].portIn.op.patchId)
                    {
                        if (CABLES.UI)
                            if (gui.patchView.getCurrentSubPatch() == triggers[i].links[spl].portIn.op.patchId.get())
                            {
                                op.patch.timer.overwriteTime = -1;

                                triggers[i].trigger();
                                return;
                            }
                    }
                }
            }
        }
    }

    if (outIndex >= 0 && outIndex < triggers.length)
    {
        outCurrent.set(outIndex);
        triggers[outIndex].trigger();
    }

    op.patch.timer.overwriteTime = -1;
    triggerAlways.trigger();
}
