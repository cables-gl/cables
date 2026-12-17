const
    inElement = op.inObject("Element", null, "element"),
    outFocus = op.outBoolNum("Has Focus");

let el = null;

inElement.onChange = () =>
{
    removeListeners();
    el = inElement.get();

    if (el && el.addEventListener)
    {
        el.addEventListener("focus", update);
        el.addEventListener("blur", update);
    }
    update();
};

op.onDelete = removeListeners;

function update()
{
    outFocus.set(!!el && document.activeElement == el);
}

function removeListeners()
{
    if (!el || !el.removeEventListener) return;
    el.removeEventListener("focus", update);
    el.removeEventListener("blur", update);
}
