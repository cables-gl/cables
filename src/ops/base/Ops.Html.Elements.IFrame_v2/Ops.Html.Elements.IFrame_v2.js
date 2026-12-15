const
    width = op.inFloat("width", 400),
    height = op.inFloat("height", 400),
    src = op.inString("URL", "https://undev.studio"),
    elId = op.inString("ID"),
    inBorder = op.inBool("Show Border", false),
    outEle = op.outObject("Element");

op.setPortGroup("Size", [width, height]);
op.setPortGroup("Attributes", [src, elId]);

function updateSize()
{
    element.style.width = width.get() + "px";
    element.style.height = height.get() + "px";
}

function updateURL()
{
    element.setAttribute("src", src.get());
    updateBorder();
}

function updateID()
{
    element.setAttribute("id", elId.get());
}

function updateBorder()
{
    if (inBorder.get())
    {
        element.style.border = null;
    }
    else
    {
        element.style.border = "0";
    }
}

var element = document.createElement("iframe");
element.style.position = "absolute";

element.style.width = "40px";
element.style.height = "40px";
element.style["z-index"] = "9999";

outEle.set(element);

let canvas = op.patch.cgl.canvas.parentElement;
canvas.appendChild(element);

width.onChange = height.onChange = updateSize;
src.onChange = updateURL;
elId.onChange = updateID;
inBorder.onChange = updateBorder;
updateSize();
updateURL();

op.onDelete = function ()
{
    // element.remove();
    element.parentNode.removeChild(element);
};
