const
    next = op.outTrigger("Next");

op.patch.on("preRenderFrame", () =>
{

    next.trigger();

});
