const
    cgl = op.patch.cgl,
    origins = [
	    "top-left", "top-middle", "top-right",
	    "center-left", "center-middle", "center-right",
	    "bottom-left", "bottom-middle", "bottom-right"
    ],
    trigger = op.inTrigger("trigger"),
    inElement = op.inObject("DOMElement"),
    inOrigin = op.inDropDown("origin", origins, "center-middle"),
    next = op.outTrigger("next"),
    sCSSMatrix = mat4.create(),
    sScalingVector = vec3.create();
op.uuid = CABLES.uuid();
let oldEle = null;

let elProjection = cgl.canvas.parentElement.querySelector("[data-provide=\"css3d\"]");
if (!elProjection)
{
    elProjection = document.createElement("div");
    elProjection.dataset.op = op.id;
    elProjection.style.position = "absolute";
    elProjection.style.top = elProjection.style.left = 0;
    elProjection.style.width = elProjection.style.height = "100%";
    elProjection.dataset.provide = "css3d";
    elProjection.style.zIndex = 1000;
    elProjection.style.pointerEvents = "none";
    elProjection.style.perspectiveOrigin = "center center";
    cgl.canvas.parentElement.appendChild(elProjection);

    let style = document.createElement("style");
    style.dataset.op = op.id;
    style.type = "text/css";
    style.textContent = [
	    ".cables-loading .cables-css3dview {visibility:hidden;pointer-events:none;backface-visibility:hidden;}",
	    ".cables-css3dview {position:absolute;left:0;top:0;width:100%;height:100%;transform-style:preserve-3d;}",
        ".cables-css3dview > * {pointer-events:auto;}",
        ".cables-css3dview.origin-top-left > * {}",
        ".cables-css3dview.origin-top-middle > * {transform:translate3d(-50%,0,0);}",
        ".cables-css3dview.origin-top-right > * {transform:translate3d(-100%,0,0);}",
        ".cables-css3dview.origin-center-left > * {transform:translate3d(0,-50%,0);}",
        ".cables-css3dview.origin-center-middle > * {transform:translate3d(-50%,-50%,0);}",
        ".cables-css3dview.origin-center-right > * {transform:translate3d(-100%,-50%,0);}",
        ".cables-css3dview.origin-bottom-left > * {transform:translate3d(0,-100%,0);}",
        ".cables-css3dview.origin-bottom-middle > * {transform:translate3d(-50%,-100%,0);}",
        ".cables-css3dview.origin-bottom-right > * {transform:translate3d(-100%,-100%,0);}"
    ].join("\n");
    elProjection.appendChild(style);
}

op.onDelete = function ()
{
    let el = elProjection.querySelector("[data-ccs3did=\"" + op.uuid + "\"]");
    if (el && el.parentElement) el.parentElement.removeChild(el);
};

function wrap(el)
{
    let view = document.createElement("div");
    view.classList.add("cables-css3dview");
    view.dataset.css3did = op.uuid;
    view.appendChild(el);
    return view;
}

inElement.onChange = function (self, el)
{
    op.onDelete();
    if (!el) return;
    elProjection.appendChild(wrap(el));
    inOrigin.onChange();
};
inOrigin.onChange = function ()
{
    let el = inElement.get();
    if (!el || !el.parentElement) return;
    DOMTokenList.prototype.remove.apply(el.parentElement.classList, origins.map(function (o) { return "origin-" + o; }));
    el.parentElement.classList.add("origin-" + inOrigin.get());
};
trigger.onTriggered = function ()
{
    let pxfov = 0.5 / (1 / cgl.pMatrix[5]) * cgl.gl.drawingBufferHeight / op.patch.cgl.pixelDensity;
    elProjection.style.perspective = (pxfov) + "px";
    // elProjection.style["-webkit-perspective"] = (pxfov) + "px";

    let a = -2 * cgl.gl.drawingBufferWidth / cgl.gl.drawingBufferHeight;
    vec3.set(
        sScalingVector,
        a / cgl.gl.drawingBufferWidth * op.patch.cgl.pixelDensity,
        -2 / cgl.gl.drawingBufferHeight * op.patch.cgl.pixelDensity,
        1
    );
    let el = inElement.get();
    if (el)
    {
        mat4.multiply(
            sCSSMatrix,
            cgl.vMatrix,
            cgl.mMatrix
        );
        mat4.scale(
            sCSSMatrix,
            sCSSMatrix,
            sScalingVector
        );

        if (el.parentElement)
            el.parentElement.style.transform = "translateZ(" + (pxfov) + "px) matrix3d(" +
            sCSSMatrix[0] + "," +
            -sCSSMatrix[1] + "," +
            sCSSMatrix[2] + "," +
            sCSSMatrix[3] + "," +

            sCSSMatrix[4] + "," +
            -sCSSMatrix[5] + "," +
            sCSSMatrix[6] + "," +
            sCSSMatrix[7] + "," +

            sCSSMatrix[8] + "," +
            -sCSSMatrix[9] + "," +
            sCSSMatrix[10] + "," +
            sCSSMatrix[11] + "," +

            sCSSMatrix[12] + "," +
            -sCSSMatrix[13] + "," +
            sCSSMatrix[14] + "," +
            sCSSMatrix[15] +
            ") scaleX(-1) translate3d(" +
            (cgl.gl.drawingBufferWidth / 2 / op.patch.cgl.pixelDensity) + "px," +
            (cgl.gl.drawingBufferHeight / 2 / op.patch.cgl.pixelDensity) + "px" +
            ",0" +
            ")";
    }
    next.trigger();
    oldEle = el;
};
inOrigin.onChange();

function removeProperties(el)
{
    if (!el) el = inElement.get();
    if (el && el.parentElement) el.parentElement.style.transform = "";
}

op.onDelete = function ()
{
    removeProperties(oldEle);
};

inElement.onLinkChanged = function ()
{
    if (!inElement.isLinked())
        removeProperties(oldEle);
};

op.addEventListener("onEnabledChange", function (enabled)
{
    if (!enabled) removeProperties();
});
