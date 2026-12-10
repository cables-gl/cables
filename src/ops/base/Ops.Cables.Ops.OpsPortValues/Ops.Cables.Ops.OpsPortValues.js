const
    inOps = op.inArray("Ops"),
    inPortName = op.inString("Port Name", "glb File"),
    inSkipMissing = op.inBool("Skip Missing", true),
    outValues = op.outArray("Values"),
    outOps = op.outArray("Ops With Port");

let listeners = [];
let soon = null;

inOps.onChange =
    inPortName.onChange =
    inSkipMissing.onChange = rebind;

op.onDelete = unbind;

function unbind()
{
    for (let i = 0; i < listeners.length; i++) listeners[i].port.off(listeners[i].id);
    listeners = [];
}

// values change without the ops array changing, e.g. a new file or Active toggled
function rebind()
{
    unbind();

    const ops = inOps.get() || [];
    for (let i = 0; i < ops.length; i++)
    {
        const p = ops[i] && ops[i].getPort ? ops[i].getPort(inPortName.get()) : null;
        if (p) listeners.push({ "port": p, "id": p.on("change", updateSoon) });
    }
    update();
}

function updateSoon()
{
    soon = CABLES.idleCallbackSoon(soon, update);
}

function update()
{
    const ops = inOps.get() || [];
    const values = [];
    const withPort = [];

    for (let i = 0; i < ops.length; i++)
    {
        const p = ops[i] && ops[i].getPort ? ops[i].getPort(inPortName.get()) : null;
        if (p)
        {
            values.push(p.get());
            withPort.push(ops[i]);
        }
        else if (!inSkipMissing.get()) values.push(null);
    }

    outValues.setRef(values);
    outOps.setRef(withPort);
    op.setUiAttribs({ "extendTitle": inPortName.get() + " (" + values.length + "x)" });
}
