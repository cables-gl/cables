const
    outSaving = op.outTrigger("Saving Patch"),
    outSel = op.outTrigger("Selection Changed"),
    outEdit = op.outTrigger("PortValueEdited"),
    outOpAdd = op.outTrigger("Op Add"),
    outOpDelete = op.outTrigger("Op Delete"),
    outOpReload = op.outTrigger("Op Reload"),
    outLink = op.outTrigger("Port Link"),
    inTriggerChanged = op.inTriggerButton("Set Changed Patch");

op.patch.on("uiSavePatch", () => { outSaving.trigger(); });
op.patch.on("uiSavePatch", () => { outSaving.trigger(); });
op.patch.on("onOpAdd", () => { outOpAdd.trigger(); });
op.patch.on("onOpDelete", () => { outOpDelete.trigger(); });
op.patch.on("onLink", () => { outLink.trigger(); });
op.patch.on(CABLES.Link.EVENT_UNLINK, () => { outLink.trigger(); });
op.patch.on(CABLES.Port.EVENT_PORT_UNLINK, () => { outLink.trigger(); });
op.patch.on("opReloaded", (opName) => { outOpReload.trigger() });

if (window.gui)
{
    window.gui.on("portValueEdited", () => { outEdit.trigger(); });
    window.gui.on("opSelectChange", () => { outSel.trigger(); });
}

inTriggerChanged.onTriggered = () =>
{
    if (!CABLES.UI) return;
    gui.savedState.setUnSaved("ui event op", op.getSubPatch());
};
