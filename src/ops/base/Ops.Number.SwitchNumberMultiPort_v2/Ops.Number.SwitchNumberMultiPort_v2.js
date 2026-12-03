const
    inIndex = op.inInt("Index", 0),
    inStrs = op.inMultiPort2("Numbers", CABLES.Port.TYPE_NUMBER),
    outResult = op.outNumber("Number"),
    outNum = op.outNumber("Num Values");

inIndex.onChange =
    inStrs.onChange = () =>
    {
        const valuePorts = inStrs.get();
        const idx = Math.ceil(Math.min(valuePorts.length - 1, Math.max(0, inIndex.get())));

        outResult.set(valuePorts[idx].get());
        outNum.set(valuePorts.length);
    };

/* minimalcore:start */
function updateUi()
{
    if (!CABLES.UI) return;
    for (let i = 0; i < inStrs.ports.length; i++) inStrs.ports[i].setUiAttribs({ "arrow": i == inIndex.get() });
}

inIndex.on("change", updateUi);
updateUi();

/* minimalcore:end */
