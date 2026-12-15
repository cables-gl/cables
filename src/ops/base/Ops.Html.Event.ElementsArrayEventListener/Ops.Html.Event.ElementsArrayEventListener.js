const
    inElements = op.inArray("Elements", null, "element"),
    eventNamePort = op.inString("Event Name", "click"),
    useCapturePort = op.inBool("Use Capture", false),
    preventDefaultPort = op.inBool("Prevent Default", true),
    stopPropagationPort = op.inBool("Stop Propagation", true),
    triggerPort = op.outTrigger("Event Trigger"),
    outIndex = op.outNumber("Index", -1),
    eventObjPort = op.outObject("Event Object"),
    eventElementPort = op.outObject("Event Element", null, "element");

op.toWorkPortsNeedsString(eventNamePort);
op.toWorkPortsNeedToBeLinked(inElements);

op.onDelete = removeListeners;

const indexKey = "op" + op.id + "listenerIndex";

let currentElements = [];
let currentEventName = "";

const handleEvent = (event) =>
{
    const element = event.currentTarget;
    outIndex.set(-1);
    if (element.dataset.hasOwnProperty(indexKey)) outIndex.set(parseInt(element.dataset[indexKey], 10));
    eventObjPort.setRef(event);
    eventElementPort.setRef(element);
    triggerPort.trigger();
};

eventNamePort.onChange =
    useCapturePort.onChange =
    preventDefaultPort.onChange =
    stopPropagationPort.onChange =
    inElements.onChange = () =>
    {
        if (!eventNamePort.get()) return;
        removeListeners(currentEventName);
        currentElements = inElements.get() || [];
        currentEventName = eventNamePort.get();
        addListeners(currentEventName);
    };

function addListeners(eventName)
{
    currentElements.forEach((element, index) =>
    {
        element.dataset[indexKey] = index;
        element.addEventListener(eventName, handleEvent, useCapturePort.get());
    });
}

function removeListeners(eventName)
{
    currentElements.forEach((element) =>
    {
        element.removeEventListener(eventName, handleEvent, useCapturePort.get());
        element.removeEventListener(eventName, handleEvent, !useCapturePort.get());
    });
}
