const fs = op.require("fs");
const path = op.require("path");
const
    inPath = op.inString("Path", "/"),
    inAbsolute = op.inBool("Absolute Paths", false),
    inIgnoreHidden = op.inBool("Ignore Hidden", false),
    reload = op.inTriggerButton("Reload"),
    outEntries = op.outArray("Entries"),
    outError = op.outBoolNum("Has Error"),
    outErrorStr = op.outString("Error");

reload.onTriggered =
    inAbsolute.onChange =
    inIgnoreHidden.onChange =
    inPath.onChange = update;

function update()
{
    try
    {
        let arr = fs.readdirSync(inPath.get());
        if (inIgnoreHidden.get()) arr = arr.filter((name) => !name.startsWith("."));
        if (inAbsolute.get()) arr = arr.map((name) => path.resolve(inPath.get(), name));
        outEntries.set(arr);
        outError.set(false);
        outErrorStr.set("");
    }
    catch (err)
    {
        outError.set(true);
        outErrorStr.set(err.message);
    }
}
