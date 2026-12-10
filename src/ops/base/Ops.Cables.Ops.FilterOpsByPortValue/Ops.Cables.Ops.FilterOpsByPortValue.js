const
    inOps = op.inArray("Ops"),
    inPortName = op.inString("Port Name", "Loaded"),
    inMode = op.inSwitch("Compare", ["==", "!=", ">", "<", ">=", "<="], "=="),
    inValue = op.inFloat("Value", 1),
    outOps = op.outArray("Result"),
    outNum = op.outNumber("Num Ops"),
    outRest = op.outArray("Not Matching");

let listeners = [];
let soon = null;

inOps.onChange =
    inPortName.onChange = rebind;

inMode.onChange =
    inValue.onChange = update;

op.onDelete = unbind;

function unbind()
{
    for (let i = 0; i < listeners.length; i++) listeners[i].port.off(listeners[i].id);
    listeners = [];
}

function getPort(o)
{
    return o && o.getPort ? o.getPort(inPortName.get()) : null;
}

function rebind()
{
    unbind();

    const ops = inOps.get() || [];
    for (let i = 0; i < ops.length; i++)
    {
        const p = getPort(ops[i]);
        if (p) listeners.push({ "port": p, "id": p.on("change", updateSoon) });
    }
    update();
}

function updateSoon()
{
    soon = CABLES.idleCallbackSoon(soon, update);
}

function compare(a, b)
{
    switch (inMode.get())
    {
        case "!=":
            return a != b;
        case ">":
            return a > b;
        case "<":
            return a < b;
        case ">=":
            return a >= b;
        case "<=":
            return a <= b;
        default:
            return a == b;
    }
}

function update()
{
    const ops = inOps.get() || [];
    const r = [];
    const rest = [];
    const v = inValue.get();

    for (let i = 0; i < ops.length; i++)
    {
        const p = getPort(ops[i]);
        if (!p) continue;
        if (compare(Number(p.get()), v)) r.push(ops[i]);
        else rest.push(ops[i]);
    }

    outOps.setRef(r);
    outRest.setRef(rest);
    outNum.set(r.length);
    op.setUiAttribs({ "extendTitle": inPortName.get() + " " + inMode.get() + " " + inValue.get() + " (" + r.length + "x)" });
}
