import { Events, Logger } from "cables-shared-client";
import { cleanJson, simpleId } from "./utils.js";
import { Link } from "./core_link.js";
import { Anim } from "./anim.js";
import { PatchVariable } from "./core_variable.js";
import { Op } from "./core_op.js";

/** @typedef {import("../../../cables_ui/src/ui/api/opsserver.js").LinterDiag} LinterDiag */
/** @typedef {import("cables-shared-client").SerializedPort} SerializedPort */

// nsrtetsrneisrt

/**
 * @typedef PortUiAttribs
 * @property  {String} [title] overwrite title of port (by default this is portname)
 * @property  {PortUiAttribsDisplay} [display] how the port is displayed and interacted in the paramerer panel
 * @property  {Boolean} [greyout] port paramater will appear greyed out, can not be
 * @property  {Boolean} [hidePort] port will be hidden from op
 * @property  {Boolean} [hideParam] port params will be hidden from parameter panel
 * @property  {Boolean} [showIndex] only for dropdowns - show value index (e.g. `0 - normal` )
 * @property  {String[]} [valueLabels] only for dropdowns - text shown instead of the value with the same index
 * @property  {String} [editorSyntax] set syntax highlighting theme for editor port
 * @property  {Boolean} [ignoreObjTypeErrors] do not auto check object types
 * @property  {string} [group] do not set manually - group ports, usually set by op.setPortGroup...
 * @property  {Boolean} [isAnimated] internal: do not set manually
 * @property  {Boolean} [useVariable] internal: do not set manually
 * @property  {string} [variableName] internal: do not set manually
 * @property  {Number} [order] internal: do not set manually
 * @property  {Number} [stride] internal: do not set manually
 * @property  {Boolean} [expose] internal: do not set manually
 * @property  {String} [increment] internal: do not set manually
 * @property  {LinterDiag[]} [editorDiagnostics] diagnostics
 * @property  {String} [axis] internal: do not set manually
 * @property  {String} [type] internal: do not set manually
 * @property  {String} [objType] internal: do not set manually
 * @property  {String} [filter] internal: do not set manually
 * @property  {boolean} [hideFormatButton] internal: do not set manually
 * @property  {boolean} [editShortcut] internal: do not set manually
 * @property  {String} [filter] internal: do not set manually
 * @property  {boolean} [preview] internal: do not set manually
 * @property  {boolean} [colorPick]
 * @property  {Array<String>} [values] internal: do not set manually
 * @property  {boolean} [boundToVar] internal: do not set manually
 * @property  {boolean} [addPort] internal: do not set manually
 * @property  {boolean} [notWorking] internal: do not set manually
 * @property  {number} [glPortIndex] internal: do not set manually
 * @property  {boolean} [readOnly] internal: do not set manually
 * @property  {Boolean} [multiPortManual] internal: do not set manually
 * @property  {Number} [multiPortNum] internal: do not set manually
 * @property  {boolean} [multiPort] internal: do not set manually
 * @property  {number} [longPort]
 * @property  {boolean} [tlDrawKeys]
 * @property  {number} [tlEase] default easing when animating parameter
 * @property  {boolean} [hover]
 * @property  {boolean} [ignoreBigPort]
 * @property  {boolean} [multiPort2]
 * @property  {boolean} [stringTrim]
 * @property  {boolean} [arrow] arrow on port for switch/route
*/

/**
 * @typedef {"bool"|"boolnum"|"button"|"buttons"|"createOpHelper"|"curve"|"dropdown"|
 *   "editor"|"file"|"gradient"|"multiport"|"range"|"readonly"|"reroute"|"sg"|"sg_vec"|
 *   "spreadsheet"|"switch"|"text"|"texture"} PortUiAttribsDisplay
 */

/**
 * Data is coming into and out of ops through input and output ports.
 *
 * @namespace external:CABLES#Port
 * @module Port
 * @example
 * const myPort=op.inString("String Port");
 */
export class Port extends Events
{
    static DIR_IN = 0;
    static DIR_OUT = 1;

    static TYPE_VALUE = 0;
    static TYPE_NUMBER = 0;
    static TYPE_FUNCTION = 1;
    static TYPE_TRIGGER = 1;
    static TYPE_OBJECT = 2;
    static TYPE_TEXTURE = 2;
    static TYPE_ARRAY = 3;
    static TYPE_DYNAMIC = 4;
    static TYPE_STRING = 5;

    static EVENT_UIATTRCHANGE = "onUiAttrChange";
    static EVENT_VALUE_CHANGE = "change";

    static EVENT_LINK_CHANGED = "onLinkChanged";
    static EVENT_LINK_REMOVED = "onLinkRemoved";
    static EVENT_PORT_UNLINK = "onPortUnlink";
    static EVENT_TRIGGER = "trigger";
    static EVENT_SUBPATCH_EXPOSE = "subpatchExpose";
    static EVENT_EXCEPTION = "exception";
    static EVENT_ANIM_UPDATED = "portAnimUpdated";
    static EVENT_ANIM_TOGGLE = "portAnimToggle";
    static EVENT_SET_VARIABLE = "portSetVariable";

    #log = new Logger("core_port");
    #oldAnimVal = -5711;

    animMuted = false;

    lastAnimTime = 0;
    #uiActiveState = true;
    #valueBeforeLink = null;
    #animated = false;
    #useVariableName = null;

    /** @type {Op} */
    #op = null;

    /** @type {Object} */
    tempData = {};

    /** @type {Port[]} */
    ports = null; // for multiport

    /**
     * @typedef PortAttribs
     * @property {string} [sg]
     */

    /**
     * @param {Op} ___op
     * @param {string} name
     * @param {number} type
     * @param {PortUiAttribs} uiAttribs
     */
    constructor(___op, name, type, uiAttribs = {}, attribs = {})
    {
        super();
        this.data = {}; // UNUSED, DEPRECATED, only left in for backwards compatibility with userops

        this.#log = new Logger("core_port", { "onError": ___op.patch.config.onError });

        /**
         * Direction of port (input(0) or output(1)).
         *
         * @type {Number}
         */
        this.direction = Port.DIR_IN;
        this.id = String(simpleId());

        /** @type {Op} */
        this.#op = ___op;

        /** @type {Array<Link>} */
        this.links = [];

        /** @type {any} */
        this.value = 0.0;

        this.name = name;

        /** @type {number} */
        this.type = type || Port.TYPE_VALUE;

        /** @type {PortUiAttribs} */
        this.uiAttribs = uiAttribs || {};

        /** @type {PortAttribs} */
        this.attribs = attribs || {};

        /** @type {Anim} */
        this.anim = null;

        this.defaultValue = null;

        this.ignoreValueSerialize = false;
        this.onLinkChanged = null;
        this.crashed = false;

        this.onValueChanged = null;
        this.onTriggered = null;
        this.changeAlways = false;
        this.forceRefChange = false;

        this.activityCounter = 0;
        this.apf = 0;
        this.activityCounterStartFrame = 0;

        this.canLink = null; // function can be overwritten
        this.preserveLinks = null;
        this.indexPort = null;

        /** @type {Port} on stack copy outputs: the head output whose links get the values and triggers */
        this.proxyPort = null;
    }

    // re-declared here because typescript declaration emit drops the "extends events"
    // /**
    //  * @param {string} eventName
    //  * @param {(...args: any[]) => any} cb
    //  * @param {string} [idPrefix]
    //  */
    // on(eventName, cb, idPrefix) { return super.on(eventName, cb, idPrefix); }

    /**
     * @param {*} listenerParam
     */
    // off(listenerParam) { return super.off(listenerParam); }

    get parent()
    {
        this.#log.stack("use port.op, not .parent");
        return this.op;
    }

    get title()
    {
        return this.uiAttribs.title || this.name;
    }

    get op()
    {
        return this.#op;
    }

    get val()
    {
        return this.get();
    }

    set val(v)
    {
        this.setValue(v);
    }

    /**
     * copy over a uiattrib from an external connected port to another port
     * @param {string} which attrib name
     * @param {Port} port source port
     * @example
     *
     *  inArray.onLinkChanged=()=>
     *  {
     *      if(inArray) inArray.copyLinkedUiAttrib("stride", outArray);
     *  };
     *
     */
    copyLinkedUiAttrib(which, port)
    {

        /* minimalcore:start */
        if (!CABLES.UI) return;
        if (!this.isLinked()) return;

        const attr = {};
        attr[which] = this.links[0].getOtherPort(this).getUiAttrib(which);
        port.setUiAttribs(attr);

    /* minimalcore:end */
    }

    /*
     * TODO make extend class for ports, like for ops only for ui
     */
    getValueForDisplay()
    {

        /* minimalcore:start */
        let str = this.value;

        if (typeof this.value === "string" || this.value instanceof String)
        {
            if (str.length > 1000)
            {
                str = str.substring(0, 999);
                str += "...";
            }
            if (this.uiAttribs && (this.uiAttribs.display == "boolnum"))
            {
                str += " - ";

                if (!this.value) str += "false";
                else str += "true";
            }

            str = str.replace(/[\u00A0-\u9999<>&]/g, function (/** @type {String} */ i)
            {
                return "&#" + i.charCodeAt(0) + ";";
            });

            if (str.length > 100) str = str.substring(0, 100);
        }
        else
        {
            str = String(this.value);
        }
        return str;

    /* minimalcore:end */
    }

    /**
     * change listener for input value ports, overwrite to react to changes
     * @example
     * const myPort=op.inString("MyPort");
     * myPort.onChange=function()
     * {
     *   console.log("was changed to: ",myPort.get());
     * }
     *
     */
    onAnimToggle() {}

    _onAnimToggle()
    {
        this.onAnimToggle();
    }

    /** Remove port. */
    remove()
    {
        this.removeLinks();
        this.#op.removePort(this);
    }

    /**
     * @param {PortAttribs} newAttribs
     */
    setAttribs(newAttribs)
    {
        let changed = false;
        for (const p in newAttribs)
        {
            if (newAttribs[p] === undefined)
            {
                delete this.attribs[p];
                continue;
            }
            if (this.attribs[p] != newAttribs[p]) changed = true;
            this.attribs[p] = newAttribs[p];

        }
    }

    /**
     * set ui attributes
     * @param {PortUiAttribs} newAttribs
     * @example
     * myPort.setUiAttribs({greyout:true});
     */
    setUiAttribs(newAttribs)
    {

        let changed = false;
        if (!this.uiAttribs) this.uiAttribs = {};

        for (const p in newAttribs)
        {
            if (newAttribs[p] === undefined)
            {
                delete this.uiAttribs[p];
                continue;
            }
            if (this.uiAttribs[p] != newAttribs[p]) changed = true;
            this.uiAttribs[p] = newAttribs[p];

            if (p == "group" && this.indexPort) this.indexPort.setUiAttribs({ "group": newAttribs[p] });
        }

        if (newAttribs.hasOwnProperty("expose")) this.#op.patch.emitEvent(Port.EVENT_SUBPATCH_EXPOSE, this.#op.uiAttribs.subPatch);

        if (changed) this.emitEvent(Port.EVENT_UIATTRCHANGE, newAttribs, this);

    }

    /**
     * get ui attributes
     * @example
     * myPort.getUiAttribs();
     */
    getUiAttribs()
    {
        return this.uiAttribs;
    }

    /**
     * get ui attribute
     * @param {String} attribName
     * <pre>
     * attribName - return value of the ui-attribute, or null on unknown attribute
     * </pre>
     * @example
     * myPort.setUiAttribs("values");
     */
    getUiAttrib(attribName)
    {

        /* minimalcore:start */
        if (!this.uiAttribs || !this.uiAttribs.hasOwnProperty(attribName)) return null;
        return this.uiAttribs[attribName];

    /* minimalcore:end */
    }

    /** Get value of port. */
    get()
    {
        if (this.#op.isStacked && this.direction == Port.DIR_IN && this.#op.patch.isInLoop() && !this.#op.patch.isHeadLoopKey())
        {
            const p = this.#op.getStackCopyPort(this);
            if (p) return p.get();
        }

        if (!this.#animated) return this.value;

        if (CABLES.UI && this.lastAnimTime == this.#op.patch.timer.getTime() && !CABLES.UI.keyframeAutoCreate)
        {
            return this.value;
        }
        if (!this.animMuted && this.lastAnimFrame != this.#op.patch.getFrameNum())
        {
            this.lastAnimTime = this.#op.patch.timer.getTime();
            this.lastAnimFrame = this.#op.patch.getFrameNum();

            let animval = this.anim.getValue(this.#op.patch.timer.getTime());

            if (this.value != animval)
            {
                this.value = animval;
                this.#oldAnimVal = this.value;
                this.forceChange();
            }
        }

        return this.value;
    }

    /**
     * Sets the value of the port and sends it to all linked ports (only for output ports).
     *
     * @param {any|any[] } v
     */
    set(v)
    {
        this.setValue(v);
    }

    /**
     * @param {object|array} v
     */
    setRef(v)
    {
        this.forceRefChange = true;
        this.setValue(v);
    }

    /**
     * @param {string|number|any} v
     */
    setValue(v)
    {
        if (v === undefined) v = null;

        if (this.type == Port.TYPE_OBJECT && this.direction == Port.DIR_OUT && CABLES.UI && CABLES.UI.showDevInfos)
        {
            CABLES.UI.countSetWarns = CABLES.UI.countSetWarns || 0;
            if (CABLES.UI.countSetWarns < 20 && v && !this.forceRefChange)
            {
                this.#log.warn("object port [" + this.name + "] uses .set [" + this.op.objName + "]");

                CABLES.UI.countSetWarns++;
            }
        }

        if (this.#op.enabled && !this.crashed)
        {
            if (this.#op.isStacked && this.direction == Port.DIR_IN && this.#op.routeStackedValue(this, v)) return;

            // in loops every iteration can go to another stack copy, so outputs forward unchanged values too
            if (v !== this.value || this.changeAlways || this.type == Port.TYPE_TEXTURE || this.type == Port.TYPE_ARRAY || (this.direction == Port.DIR_OUT && this.#op.patch.isInLoop()))
            {
                if (this.#animated && CABLES.UI)
                {
                    CABLES.UI.PREVISKEYVAL = null;
                    if (!CABLES.UI.keyframeAutoCreate) CABLES.UI.PREVISKEYVAL = v;
                }

                if (this.#animated && CABLES.UI && CABLES.UI.keyframeAutoCreate)
                {
                    let t = this.#op.patch.timer.getTime();
                    if (CABLES.UI && CABLES.Patch.getGui().glTimeline) CABLES.Patch.getGui().glTimeline.createKey(this.anim, t, v);
                    else this.anim.setValue(t, v);
                }
                else
                {
                    try
                    {
                        this.value = v;
                        this.forceChange();
                    }
                    catch (ex)
                    {
                        this.crashed = true;

                        this.setValue = function (_v) {};
                        this.onTriggered = function () {};

                        this.#log.error("exception in ", this.#op);
                        this.#log.error(ex);

                        this.#op.patch.emitEvent(Port.EVENT_EXCEPTION, ex, this.#op);
                    }

                    if (this.type == Port.TYPE_TEXTURE && this.#op && this.#op.patch && this.#op.patch.isEditorMode())CABLES.Patch.getGui().texturePreview().updateTexturePort(this);
                }

                if (this.direction == Port.DIR_OUT) for (let i = 0; i < this.links.length; ++i) this.links[i].setValue();
            }

            if (this.proxyPort) this.forwardToProxy();
        }
    }

    /**
     * stack copies send their output through the head links, with their own loop key as current key
     */
    forwardToProxy()
    {
        const patch = this.#op.patch;
        const links = this.proxyPort.links;
        patch.pushLoopKey(this.#op.stackKeyIndices);
        for (let i = 0; i < links.length; i++) links[i].setValueFromStackCopy(this.value, this.forceRefChange);
        patch.popLoopKey();
    }

    /**
     * sets the value without checking if it changed
     * @param {any} v
     */
    setValueForced(v)
    {
        this.value = v;
        this.forceChange();
        if (this.direction == Port.DIR_OUT) for (let i = 0; i < this.links.length; ++i) this.links[i].setValue();
    }

    updateAnim()
    {
        if (!this.#animated || this.animMuted) return;
        this.value = this.get();

        if (this.#oldAnimVal != this.value || this.changeAlways)
        {
            this.#oldAnimVal = this.value;
            this.forceChange();
        }

        this.#oldAnimVal = this.value;
    }

    forceChange()
    {
        if (this.#op.isStacked && this.direction == Port.DIR_IN && this.type != Port.TYPE_FUNCTION && this.#op.patch.isInLoop() && !this.#op.patch.isHeadLoopKey())
        {
            const p = this.#op.getStackCopyPort(this);
            if (p) p.forceChange();
            return;
        }

        if (this.onValueChanged || this.onChange)
        {

        /*
         * very temporary: deprecated warning!!!!!!!!!
         * if(params.length>0) this._log.warn('TOM: port has onchange params!',this._op.objName,this.name);
         */
        }
        this._activity();
        this.emitEvent(Port.EVENT_VALUE_CHANGE, this.value, this);

        if (this.onChange) this.onChange(this, this.value);
        else if (this.onValueChanged) this.onValueChanged(this, this.value); // deprecated
    }

    /**
     * Returns the port type as a string, e.g. "Function", "Value"...
     *
     * @return {String} type
     */
    getTypeString()
    {
        return Port.getTypeString(this.type);
    }

    /**
     * @param {Object} objPort
     */
    deSerializeSettings(objPort)
    {
        if (!objPort) return;
        if (objPort.animated) this.setAnimated(objPort.animated);
        if (objPort.useVariable) this.setVariableName(objPort.useVariable);

        if (objPort.attribs) this.attribs = objPort.attribs;

        /* minimalcore:start */
        if (objPort.title) this.setUiAttribs({ "title": objPort.title });
        if (objPort.expose) this.setUiAttribs({ "expose": true });
        if (objPort.order) this.setUiAttribs({ "order": objPort.order });

        /* minimalcore:end */

        if (objPort.multiPortManual) this.setUiAttribs({ "multiPortManual": objPort.multiPortManual });
        if (objPort.multiPortNum) this.setUiAttribs({ "multiPortNum": objPort.multiPortNum });

        if (objPort.anim)
        {

            if (!this.anim) this.anim = new Anim({ "name": "port " + this.name });
            this.#op.hasAnimPort = true;
            this.anim.port = this;

            this.anim.deserialize(objPort.anim, true, this.op.patch.clipAnims);
            this.#op.patch.emitEvent(Port.EVENT_ANIM_UPDATED, this.#op, this, this.anim);

            this.bindAnimListeners();
            this.anim.sortKeys();
        }
    }

    /**
     * @param {any} v
     */
    setInitialValue(v)
    {
        if (this.op.preservedPortLinks[this.name])
        {
            for (let i = 0; i < this.op.preservedPortLinks[this.name].length; i++)
            {
                const lobj = this.op.preservedPortLinks[this.name][i];
                this.op.patch._addLink(
                    lobj.objIn,
                    lobj.objOut,
                    lobj.portIn,
                    lobj.portOut);
            }
        }

        if (this.op.preservedPortValues && this.op.preservedPortValues.hasOwnProperty(this.name) && this.op.preservedPortValues[this.name] !== undefined)
        {
            this.set(this.op.preservedPortValues[this.name]);
        }
        else
        if (v !== undefined) this.set(v);
        if (v !== undefined) this.defaultValue = v;
    }

    getSerialized()
    {

        /* minimalcore:start */

        if (CABLES.minimalSeralize && this.get() == this.defaultValue)
        {

            // console.log("minimize: ignored port");
            if (this.type != Port.TYPE_OBJECT && !this.isAnimated) return "";
        }

        /** @type {SerializedPort} */
        let obj = { "name": this.getName() };

        if (this.attribs && Object.keys(this.attribs).length > 0) obj.attribs = this.attribs;

        if (!this.ignoreValueSerialize && this.links.length === 0)
        {
            if (this.type == Port.TYPE_OBJECT && this.value && this.value.tex) {}
            else obj.value = this.value;
        }
        if (this.#useVariableName) obj.useVariable = this.#useVariableName;
        if (this.#animated) obj.animated = true;
        if (this.anim) obj.anim = this.anim.getSerialized();
        if (this.uiAttribs.multiPortNum) obj.multiPortNum = this.uiAttribs.multiPortNum;
        if (this.uiAttribs.multiPortManual) obj.multiPortManual = this.uiAttribs.multiPortManual;

        if (this.uiAttribs.display == "file") obj.display = this.uiAttribs.display;
        if (this.uiAttribs.expose)
        {
            obj.expose = true;
            if (this.uiAttribs.hasOwnProperty("order")) obj.order = this.uiAttribs.order;
        }
        if (this.uiAttribs.title) obj.title = this.uiAttribs.title;
        if ((this.preserveLinks || this.direction == Port.DIR_OUT) && this.links.length > 0)
        {
            obj.links = [];
            for (const i in this.links)
            {
                if (!this.links[i].ignoreInSerialize && (this.links[i].portIn && this.links[i].portOut)) obj.links.push(this.links[i].getSerialized());
            }
        }

        if (this.direction == Port.DIR_IN && this.links.length > 0)
        {
            for (const i in this.links)
            {
                if (!this.links[i].portIn || !this.links[i].portOut) continue;

                const otherp = this.links[i].getOtherPort(this);
                // check if functions exist, are defined in core_extend_ops code in ui
                if (otherp.op.isInSubpatchop && this.op.isInSubpatchop)
                {
                    if (otherp.op.isInSubpatchop() && !this.op.isInSubpatchop())
                    {
                        obj.links = obj.links || [];
                        obj.links.push(this.links[i].getSerialized());
                    }
                }
            }
        }

        if (obj.links && obj.links.length == 0) delete obj.links;
        if (this.type === Port.TYPE_FUNCTION) delete obj.value;
        if (this.type === Port.TYPE_FUNCTION && this.links.length == 0) obj = null;
        if (obj && Object.keys(obj).length == 1 && obj.name)obj = null; // obj is null if there is no real information other than name

        cleanJson(obj);

        return obj;

        /* minimalcore:end */
    }

    /**
     * will be overwritten in ui
     * @param {Port} port1
     * @param {Port} port2
     * @returns {boolean}
     */
    shouldLink(port1, port2)
    {
        return !!(port1 && port2);
    }

    /** Removes all links from the port. */
    removeLinks()
    {
        let count = 0;
        while (this.links.length > 0)
        {
            count++;

            /* minimalcore:start */
            if (count > 5000)
            {
                this.#log.warn("could not delete links... / infinite loop");
                this.links.length = 0;
                break;
            }

            /* minimalcore:end */
            this.links[0].remove();
            this.op.patch.emitEvent(Port.EVENT_PORT_UNLINK, this);
        }
    }

    /**
     * Removes the given link from the port.
     *
     * @param {Link} link
     */
    removeLink(link)
    {
        for (let i = 0; i < this.links.length; i++)
            if (this.links[i] == link)
                this.links.splice(i, 1);

        if (this.direction == Port.DIR_IN)
        {
            if (this.type == Port.TYPE_VALUE) this.setValue(this.#valueBeforeLink || 0);
            else this.setValue(this.#valueBeforeLink || null);
        }

        /* minimalcore:start */
        if (CABLES.UI && this.#op.checkLinkTimeWarnings) this.#op.checkLinkTimeWarnings();

        /* minimalcore:end */

        try
        {
            if (this.onLinkChanged) this.onLinkChanged();
            this.emitEvent(Port.EVENT_LINK_CHANGED);
            this.emitEvent(Port.EVENT_LINK_REMOVED);
            this.#op.emitEvent(Port.EVENT_LINK_CHANGED);
            this.op.patch.emitEvent(Port.EVENT_PORT_UNLINK, this);
        }
        catch (e)
        {
            this.#log.error(e);
        }
    }

    /** Return port name. */
    getName()
    {
        return this.name;
    }

    /** Return port name or title. */
    getTitle()
    {
        if (this.uiAttribs.title) return this.uiAttribs.title;
        return this.name;
    }

    /**
     * @param {Link} l
     */
    addLink(l)
    {
        this.#valueBeforeLink = this.value;
        this.links.push(l);

        /* minimalcore:start */
        if (CABLES.UI && this.#op.checkLinkTimeWarnings) this.#op.checkLinkTimeWarnings();

        /* minimalcore:end */

        try
        {
            if (this.onLinkChanged) this.onLinkChanged();
            this.emitEvent(Port.EVENT_LINK_CHANGED);
            this.#op.emitEvent(Port.EVENT_LINK_CHANGED);
        }
        catch (e)
        {
            this.#log.error(e);
        }
    }

    /**
     * Returns the link that connects this port to otherPort.
     *
     * @param {Port} p2 otherPort
     */
    getLinkTo(p2)
    {
        for (const i in this.links) if (this.links[i].portIn == p2 || this.links[i].portOut == p2) return this.links[i];
    }

    /**
     * Removes the link that connects this port to otherPort.
     *
     * @param {Port} p2 otherPort
     */
    removeLinkTo(p2)
    {
        for (const i in this.links)
        {
            if (this.links[i].portIn == p2 || this.links[i].portOut == p2)
            {
                this.links[i].remove();

                /* minimalcore:start */
                if (CABLES.UI && this.#op.checkLinkTimeWarnings) this.#op.checkLinkTimeWarnings();

                /* minimalcore:end */

                if (this.onLinkChanged) this.onLinkChanged();
                this.emitEvent(Port.EVENT_LINK_CHANGED);
                this.emitEvent(Port.EVENT_LINK_REMOVED);
                this.op.patch.emitEvent(Port.EVENT_PORT_UNLINK, this);
                return;
            }
        }
    }

    /**
     * Returns true if the port is linked to otherPort.
     *
     * @param {Port} p2 otherPort
     */
    isLinkedTo(p2)
    {
        for (const i in this.links) if (this.links[i].portIn == p2 || this.links[i].portOut == p2) return true;

        return false;
    }

    _activity()
    {
        this.activityCounter++;
    }

    /** Triggers the linked ports (usually invoked on an output trigger port). */
    trigger()
    {
        // copies trigger through the head port, so the head only resends at its own key
        if (this.direction == Port.DIR_OUT && this.#op.patch.isInLoop() && (this.#op.isStackCopy || (this.#op.isStacked && this.#op.patch.isHeadLoopKey()))) this.#op.resendStackOutputs();

        if (this.proxyPort)
        {
            const patch = this.#op.patch;
            patch.pushLoopKey(this.#op.stackKeyIndices);
            this.proxyPort.trigger();
            patch.popLoopKey();
            return;
        }

        const linksLength = this.links.length;

        this._activity();
        if (linksLength === 0) return;
        if (!this.#op.enabled) return;

        let portTriggered = null;
        try
        {
            for (let i = 0; i < linksLength; ++i)
            {
                if (this.links[i].portIn)
                {
                    portTriggered = this.links[i].portIn;

                    portTriggered.op.patch.pushTriggerStack(portTriggered);
                    if (!portTriggered._onTriggered)
                    {
                        this.#log.log("no porttriggered?!", portTriggered, portTriggered._onTriggered); // eslint-disable-line
                    }
                    else
                        portTriggered._onTriggered();

                    portTriggered.op.patch.popTriggerStack();
                }
                if (this.links[i]) this.links[i].activity();
            }
        }
        catch (ex)
        {
            if (!portTriggered) return this.#log.error("unknown port error");

            /* minimalcore:start */
            portTriggered.op.enabled = false;
            portTriggered.op.setUiError("crash", "op crashed, port exception " + portTriggered.name, 3);

            if (this.#op.patch.isEditorMode())
            {
                if (portTriggered.op.onError) portTriggered.op.onError(ex);
            }

            /* minimalcore:end */
            this.#log.error("exception in port: ", portTriggered.name, portTriggered.op.name, portTriggered.op.id);
            this.#log.error(ex);

        }
    }

    /* minimalcore:start */
    call()
    {
        this.#log.warn("call deprecated - use trigger() ");
        this.trigger();
    }

    /* minimalcore:end */

    execute()
    {
    }

    /**
     * @param {string} n
     */
    setVariableName(n)
    {
        this.#useVariableName = n;

        this.#op.patch.on("variableRename", (oldname, newname) =>
        {
            if (oldname != this.#useVariableName) return;
            this.#useVariableName = newname;
        });
    }

    getVariableName()
    {
        return this.#useVariableName;
    }

    /**
     * @param {String} varName
     */
    setVariable(varName)
    {
        this.setAnimated(false);
        const attr = { "useVariable": false };

        if (this._variableIn && this._varChangeListenerId)
        {
            this._variableIn.off(this._varChangeListenerId);
            this._variableIn = null;
        }

        if (varName)
        {
            this._variableIn = this.#op.patch.getVar(varName);

            if (!this._variableIn)
            {
                // this._log.warn("PORT VAR NOT FOUND!!!", v);
            }
            else
            {
                if (this.type == Port.TYPE_OBJECT)
                {
                    this._varChangeListenerId = this._variableIn.on("change", () => { this.set(null); this.set(this._variableIn.getValue()); });
                }
                else
                {
                    this._varChangeListenerId = this._variableIn.on("change", this.set.bind(this));
                }

                this.set(this._variableIn.getValue());
                this.forceChange();
            }

            this.#useVariableName = varName;
            attr.useVariable = true;
            attr.variableName = this.#useVariableName;
        }
        else
        {
            attr.variableName = this.#useVariableName = null;
            attr.useVariable = false;
        }

        this.setUiAttribs(attr);
        this.#op.patch.emitEvent(Port.EVENT_SET_VARIABLE, this.#op, this, varName);
    }

    /**
     * @param {boolean} a
     */
    _handleNoTriggerOpAnimUpdates(a)
    {
        let hasTriggerPort = false;
        // for (let i = 0; i < this._op.portsIn.length; i++)
        // {
        //     if (this._op.portsIn[i].type == Port.TYPE_FUNCTION)
        //     {
        //         hasTriggerPort = true;
        //         break;
        //     }
        // }

        if (!hasTriggerPort)
        {
            if (a)
                this._notriggerAnimUpdate = this.#op.patch.on("onRenderFrame", () =>
                {
                    this.updateAnim();
                });
            else if (this._notriggerAnimUpdate) this._notriggerAnimUpdate = this.#op.patch.off(this._notriggerAnimUpdate);
        }
    }

    bindAnimListeners()
    {
        this.anim.on(Anim.EVENT_CHANGE, () =>
        {
            this.#op.patch.emitEvent(Port.EVENT_ANIM_UPDATED, this.#op, this, this.anim);
            this.#op.patch.updateAnimMaxTimeSoon();
        });
        this.anim.on(Anim.EVENT_KEY_DELETE, () =>
        {
            this.#op.patch.updateAnimMaxTimeSoon();
        });

    }

    /**
     * @param {boolean} a
     */
    setAnimated(a)
    {
        if (a && this.#op.isStacked)
        {
            this.#log.warn("stacked ops can not have animated ports", this.#op.objName, this.name);
            return;
        }
        let changed = false;
        if (this.#animated != a)
        {
            this.#animated = a;
            this.#op.hasAnimPort = true;
            changed = true;
        }

        if (this.#animated && !this.anim)
        {
            this.anim = new Anim({ "name": "port " + this.name });
            this.bindAnimListeners();
        }

        if (this.#animated)
        {
            let time = 0;
            if (this.#op.patch.gui && this.#op.patch.gui.glTimeline)time = this.#op.patch.timer.getTime();// if timeline is already used otherwise create first key at 0
            if (this.anim.keys.length == 0) this.anim.setValue(time, this.value);
        }
        else
        {
            this.anim = null;
        }

        this._handleNoTriggerOpAnimUpdates(a);

        this.#op.patch.emitEvent(Port.EVENT_ANIM_TOGGLE, this.#op, this, this.anim);

        this.setUiAttribs({ "isAnimated": this.#animated });
        if (changed) this._onAnimToggle();
    }

    toggleAnim()
    {

        /* minimalcore:start */
        this.setAnimated(!this.#animated);
        this.setUiAttribs({ "isAnimated": this.#animated });
        this.#op.patch.emitEvent(Port.EVENT_ANIM_UPDATED, this.#op, this, this.anim);
        this.#op.patch.emitEvent(Port.EVENT_ANIM_TOGGLE, this.#op, this, this.anim);

        /* minimalcore:end */
    }

    /**
     * <pre>
     * CABLES.Port.TYPE_VALUE = 0;
     * CABLES.Port.TYPE_FUNCTION = 1;
     * CABLES.Port.TYPE_OBJECT = 2;
     * CABLES.Port.TYPE_TEXTURE = 2;
     * CABLES.Port.TYPE_ARRAY = 3;
     * CABLES.Port.TYPE_DYNAMIC = 4;
     * CABLES.Port.TYPE_STRING = 5;
     * </pre>
     * @return {Number} type of port
     */
    getType()
    {
        return this.type;
    }

    /**
     * @return {Boolean} true if port is linked
     */
    isLinked()
    {
        return this.links.length > 0 || this.#animated || this.#useVariableName != null;
    }

    isBoundToVar()
    {
        const b = this.#useVariableName != null;
        this.uiAttribs.boundToVar = b;
        return b;
    }

    /**
     * @return {Boolean} true if port is animated
     */
    isAnimated()
    {
        return this.#animated;
    }

    /**
     * @return {Boolean} true if port is hidden
     */
    isHidden()
    {
        return this.uiAttribs.hidePort;
    }

    /**
     * Set callback, which will be executed when port was triggered (usually output port).
     *
     * @param {string} [name] used for triggerButtons (multiple buttons...)
     */
    _onTriggered(name)
    {
        this._activity();
        if (this.#op.hasAnimPort) this.#op.updateAnims();

        if (this.#op.isStacked && this.#op.enabled && this.#op.routeStackedTrigger(this, name)) return;
        if (this.#op.enabled && this.onTriggered) this.onTriggered();

        if (this.#op.enabled) this.emitEvent(Port.EVENT_TRIGGER, name);
    }

    /**
     * @deprecated
     * @param {function} cb
     */
    onValueChange(cb)
    {
        this.onChange = cb;
    }

    /**
     * @deprecated
     */
    hidePort() {}

    /**
     * Returns the port type string, e.g. "value" based on the port type number
     * @param {Number} type - The port type number
     * @returns {String} - The port type as string
     */
    static portTypeNumberToString(type)
    {

        /* minimalcore:start */
        if (type == Port.TYPE_VALUE) return "value";
        if (type == Port.TYPE_FUNCTION) return "function";
        if (type == Port.TYPE_OBJECT) return "object";
        if (type == Port.TYPE_ARRAY) return "array";
        if (type == Port.TYPE_STRING) return "string";
        if (type == Port.TYPE_DYNAMIC) return "dynamic";
        return "unknown";

        /* minimalcore:end */
    }

    /**
     * @param {number} t
     */
    static getTypeString(t)
    {
        // todo:needed only in ui ?remove from core?

        /* minimalcore:start */
        if (t == Port.TYPE_VALUE) return "Number";
        if (t == Port.TYPE_FUNCTION) return "Trigger";
        if (t == Port.TYPE_OBJECT) return "Object";
        if (t == Port.TYPE_DYNAMIC) return "Dynamic";
        if (t == Port.TYPE_ARRAY) return "Array";
        if (t == Port.TYPE_STRING) return "String";
        return "Unknown";

        /* minimalcore:end */
    }
// rtsnetsrneisrt
}
