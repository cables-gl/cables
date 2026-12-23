const mkdirp = op.require("mkdirp");

const
    inPath = op.inString("Path", "/"),
    exec = op.inTriggerButton("Create"),
    outNext = op.outTrigger("Next");

if (typeof mkdirp === "function")
    exec.onTriggered = () =>
    {
        mkdirp(inPath.get()).then(
            () =>
            {
                outNext.trigger();
            });
    };
