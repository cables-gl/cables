const
    inName = op.inString("Name", "GltfScene"),
    inCase = op.inBool("Case Sensitive", false),
    inActive = op.inBool("Active", true),
    result = op.outArray("Result"),
    outNum = op.outNumber("Num Ops");

let soon = null;

const listenerIds = [
    op.patch.on(CABLES.Patch.EVENT_OP_ADDED, updateSoon),
    op.patch.on(CABLES.Patch.EVENT_OP_DELETED, updateSoon),
    op.patch.on(CABLES.Patch.EVENT_PATCHLOADEND, updateSoon)
];

op.onDelete = () =>
{
    for (const id of listenerIds) op.patch.off(id);
    clearTimeout(soon);
};

inName.onChange =
    inCase.onChange =
    inActive.onChange = update;

function updateSoon()
{
    soon = CABLES.idleCallbackSoon(soon, update);
}

function update()
{
    let str = inName.get() || "";
    if (!inCase.get()) str = str.toLowerCase();

    const r = [];
    if (str && inActive.get() && op.patch.isEditorMode())
    {
        const ops = op.patch.ops;
        for (let i = 0; i < ops.length; i++)
        {
            let name = ops[i].objName || "";
            if (!inCase.get()) name = name.toLowerCase();
            if (ops[i] != op && name.includes(str)) r.push(ops[i]);
        }
    }
    result.setRef(r);
    outNum.set(r.length);
    op.setUiAttribs({ "extendTitle": inName.get() + " (" + r.length + "x)" });
}
