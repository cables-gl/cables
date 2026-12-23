import { Events, Logger } from "cables-shared-client";
import { cleanJson, cloneObject, shortId } from "./utils.js";
import { Port } from "./core_port.js";
import { SwitchPort } from "./core_port_switch.js";
import { MultiPort } from "./core_port_multi.js";
import { Patch } from "./core_patch.js";
import { MultiPort2 } from "./core_port_multi2.js";
import { showUiErrors } from "./uierrors.js";

/** @typedef {import("../corelibs/shadergraph/shadergraphprogram.js").ShaderNode} ShaderNode */
/** @typedef {import("./core_port.js").PortUiAttribs} PortUiAttribs */
/** @typedef {import("cables-shared-client").SerializedOp} SerializedOp */

/**
 * a op id of a single of many that are living in a patch
 * @typedef OpInstanceId
 * @type string
 */

/**
 * a unique op id of One op, like OpName
 * @typedef OpId
 * @type string
 */

/**
 * a full opname, e.g. Ops.Gl.Mainloop
 * @typedef OpName
 * @type string
 */

/**
 * @typedef Translation
 * @property {number} [x]
 * @property {number} [y]
 */

/**
 * @typedef TranslationTemp
 * @property {number} [x]
 * @property {number} [y]
 * @property {number} [w]
 * @property {number} [h]
 */
/**
 * @typedef UiAttrArea
 * @property {String} [id]
 * @property {number} [x]
 * @property {number} [y]
 * @property {number} [w]
 * @property {number} [h]
 * @property {number} [origW]
 * @property {number} [origH]
 */

/**
 * @typedef OpAttribs
 * @property {string[]} [tags] tags
 * @property {string} [area] area
 * @property {boolean} [stacked] op runs a hidden copy for every loop iteration
 * @property {string} [areaId] id of the area this op spans, children reference it with attribs.area
 */

/**
 * @typedef HistoryObject
 * @property {HistoryUserObject} [lastInteractionBy]
 * @property {number} [lastInteractionAt]
 */
/**
 * @typedef HistoryUserObject
 * @property {string} [name]
 */

/**
 * @typedef UiError
 * @property {string} txt
 * @property {number} level
 * @property {string} id
 * @property {UiErrorOptions} options
 */

/**
 * @typedef UiErrorOptions
 * @property {string} button
 * @property {Function} buttonCb
 */

/**
 * @typedef OpUiAttribs
 * @property {string} [title] overwrite op title
 * @property {string} [hidePort] hidePort
 * @property {string} [title] overwrite op title
 * @property {String} [title=''] overwrite title of port (by default this is portname)
 * @property {string} [extendTitle] extended op title, shown in grey next to op name
 * @property {object} [storage]
 * @property {boolean} [working]
 * @property {boolean} [bookmarked]
 * @property {boolean} [selected]
 * @property {boolean} [disabled]
 * @property {boolean} [loading]
 * @property {boolean} [resizable]
 * @property {boolean} [hidden]
 * @property {UiError[]} [uierrors]
 * @property {string} [color]
 * @property {UiAttrArea} [area]
 * @property {boolean} [areaCollapsed]
 * @property {string} [comment]
 * @property {number} [height]
 * @property {number} [width]
 * @property {Translation} [translate]
 * @property {TranslationTemp} [translateTemp]
 * @property {string} [subPatch]
 * @property {object} [subPatchOp]
 * @property {string} [tempSubOldOpId]
 * @property {string} [comment_title]
 * @property {boolean} [highlighted]
 * @property {boolean} [highlightedMore]
 * @property {string} [mathTitle]
 * @property {string} [extendTitlePort]
 * @property {string} [display]
 * @property {boolean} [hasArea]
 * @property {boolean} [collapsable]
 * @property {boolean} [scopeArea]
 * @property {boolean} [selectChildsOnClick] clicking the area op selects all ops in its area
 * @property {boolean} [resizableX]
 * @property {boolean} [resizableY]
 * @property {boolean} [allowStacking]
 * @property {boolean} [moveableOnlyY]
 * @property {number} [tlOrder]
 * @property {number} [heatmapIntensity]
 * @property {string} [commentOverwrite]
 * @property {string} [comment_text]
 * @property {HistoryObject} [history]
 * @property {boolean} [createdLocally]
 * @property {boolean} [stretchPorts]
 * @property {number} [vizLayerMaxZoom]
 * @property {boolean} [widthOnlyGrow]
 * @property {number} [forceAspect]
 * @property {boolean} [vizLayerFullOpSize]
 * @property {boolean} [pasted]
 */

/**
 * @typedef OpTempData
 * @property {Object} [origData]
 * @property {Object} [scopeAreaEndOp]
 * @property {Object} [scopeAreaStartOp]
 * @property {ShaderNode} [shaderNode]
 */

/**
 * @typedef CorePatch
 * @type Patch
 */

/**
 * @template T
 * @extends {Events}
*/
export class Op extends Events
{
    static OP_VERSION_PREFIX = "_v";
    static EVENT_INIT = "init";
    static EVENT_UIATTR_CHANGE = "onUiAttribsChange";
    static EVENT_PORT_ADD = "onPortAdd";
    static EVENT_PORT_REMOVE = "onPortRemove";
    static EVENT_PORT_REMOVED = "onPortRemoved";
    static EVENT_PORT_ORDER_CHANGE = "portOrderChanged";
    static EVENT_STORAGE_CHANGE = "onStorageChange";
    static EVENT_LINK_CHANGED = "onLinkChanged";
    static EVENT_STACKED_CHANGED = "stackedChanged";
    static EVENT_STACK_COPIES_CHANGED = "stackCopiesChanged";
    static MAX_STACK_DEPTH = 8;

    static UI_ERRORLEVEL_HINT = 0;
    static UI_ERRORLEVEL_WARNING = 1;
    static UI_ERRORLEVEL_ERROR = 2;
    static UI_ERRORLEVEL_NOTWORKING = 2;

    #objName = "";
    #log = new Logger("core_op");

    #shortOpName = "";

    /** @type {OpId} */
    opId = "";

    /** @type {OpInstanceId} */
    id = "";

    /** @type {Array<Port>} */
    portsOut = [];

    /** @type {Patch} */
    patch = null;

    /** @type {OpTempData} */
    tempData = {};

    /** @type {Object.<string, any>} op-specific data to be included in export */
    storage = {};

    /** @type {Array<Port>} */
    portsIn = [];
    portsInData = []; // original loaded patch data

    /** @type {OpUiAttribs} */
    uiAttribs = {};

    /** @type {OpAttribs} */
    attribs = {};

    enabled = true;

    onFileChanged = null; // @TODO remove and use events
    onFileUploaded = null; // @TODO remove and use events
    onAnimFrame = null;
    onAnimFramePre = null;

    preservedPortTitles = {};
    preservedPortValues = {};
    preservedPortLinks = {};

    /* minimalcore:start */

    /**
     * @typedef LinkTimeRules
     * @property {Port[]} needsLinkedToWork
     * @property {Port[]} needsStringToWork
     * @property {string} needsParentOp
     * @property {string} forbiddenParent
     * @property {number} forbiddenParentType
     */
    /** @type {LinkTimeRules} */
    linkTimeRules = {
        "needsLinkedToWork": [],
        "needsStringToWork": [],
        "needsParentOp": null,
        "forbiddenParentType": null,
        "forbiddenParent": null
    };

    inValueSlider = this.inFloatSlider;

    /* minimalcore:end */

    shouldWork = {};
    hasUiErrors = 0;

    /** @type {Object} */
    uiErrors = {};
    hasAnimPort = false;
    isStacked = false;
    isStackCopy = false;

    /** @type {string} loop key of a stack copy, e.g. "3" or "1/3" */
    stackKey = null;

    /** @type {number[]} */
    stackKeyIndices = null;

    /** @type {number} number of stacks (instances/iterations/copies) */
    stackCount = 0;

    /** @type {Map<string, Op>} */
    #stackCopies = null;

    /** @type {Port} */
    patchId = null; // will be defined by subpatchops

    /* minimalcore:start */
    // UNUSED, DEPRECATED, only left in for backwards compatibility with userops
    data = {};
    onLoadedValueSet = null;

    /* minimalcore:end */

    /**
     * @param {Patch} _patch
     * @param {String} _objName
     * @param {String} _id=null
    */
    constructor(_patch, _objName, _id = null)
    {
        super();

        this.opId = _id;
        this.#objName = _objName;
        this.patch = _patch;

        this.#shortOpName = CABLES.getShortOpName(_objName);

        this.id = _id || shortId(); // instance id
        this.onAddPort = null;
        this.onCreate = null;
        this.onResize = null;
        this.onLoaded = null;
        this.onDelete = null;
        this.onError = null;

        /**
         * overwrite this to prerender shader and meshes / will be called by op `loadingStatus`
         */
        this.preRender = null;

        /**
         * overwrite this to initialize your op
         */
        this.init = null;

        /**
         * Implement to render 2d canvas based graphics from in an op - optionaly defined in op instance
         * @param {CanvasRenderingContext2D} context of canvas 2d
         * @param {Object} layer info
         * @param {number} layer.x x position on canvas
         * @param {number} layer.y y position on canvas
         * @param {number} layer.width width of canvas
         * @param {number} layer.height height of canvas
         * @param {number} layer.scale current scaling of patchfield view
         */
    }

    // re-declared here because typescript declaration emit drops the "extends events"
    /**
     * @param {string} eventName
     * @param {(...args: any[]) => any} cb
     * @param {string} [idPrefix]
     */
    // on(eventName, cb, idPrefix) { return super.on(eventName, cb, idPrefix); }

    /**
     * @param {*} listenerParam
     */
    // off(listenerParam) { return super.off(listenerParam); }

    /**
     * @param {string} which
     * @param {*} [param1]
     * @param {*} [param2]
     * @param {*} [param3]
     * @param {*} [param4]
     * @param {*} [param5]
     * @param {*} [param6]
     */
    // emitEvent(which, param1, param2, param3, param4, param5, param6) { return super.emitEvent(which, param1, param2, param3, param4, param5, param6); }

    /* minimalcore:start */
    // functions to be overwritten in core_extend_op

    /** @returns {Port} */
    getFirstPortIn() { return null; }

    /** @returns {Port} */
    getFirstPortOut() { return null; }
    isInBlueprint2() { return false; } // keep for compatibility
    /** @returns {OpId|false} */
    isInSubpatchop() { return false; }

    /** @returns {string} */
    getSubPatch() { return Patch.DEFAULT_SUBPATCHID; }

    /* minimalcore:end */

    get name()
    {
        return this.getTitle();
    }

    set name(n)
    {
        this.setTitle(n);
    }

    get tags()
    {
        return this.attribs.tags || [];
    }

    /**
     * @param {string[]} n
     */
    set tags(n)
    {
        this.attribs.tags = n || [];
    }

    /**
     * @param {string} on
     */
    set _objName(on)
    {
        this.#objName = on;
        this.#log = new Logger("op " + on);

        this.#log = new Logger("op " + on, { "onError": this.patch.config.onError });
    }

    get objName()
    {
        return this.#objName;
    }

    get shortName()
    {
        return this.#shortOpName;
    }

    /**
     * op.require
     *
     * @param {String} _name - module name
     * @returns {Object}
     */
    /* minimalcore:start */
    require(_name)
    {
        if (CABLES.platform && CABLES.StandaloneElectron && !CABLES.platform.frontendOptions.isElectron)
            this.setUiError("notstandalone", "This op will only work in cables standalone version", 3);

        return null;
    }

    /* minimalcore:end */

    /* minimalcore:start */
    checkMainloopExists()
    {
        if (!CABLES.UI) return;
        if (!this.patch.tempData.mainloopOp) this.setUiError("nomainloop", "patch should have a mainloop to use this op");
        else this.setUiError("nomainloop", null);
    }

    /* minimalcore:end */

    /** @returns {string} */
    getTitle()
    {
        if (!this.uiAttribs) return "nouiattribs" + this.shortName;

        return this.uiAttribs.title || this.#shortOpName;
    }

    /**
     * @param {string} title
     */
    setTitle(title)
    {

        if (title != this.getTitle()) this._setUiAttrib({ "title": title });
    }

    /* minimalcore:start */
    /**
     * @param {Object} newAttribs
     */
    setStorage(newAttribs)
    {
        if (!newAttribs) return;
        this.storage = this.storage || {};

        let changed = false;
        for (const p in newAttribs)
        {
            if (this.storage[p] != newAttribs[p]) changed = true;
            this.storage[p] = newAttribs[p];
        }

        if (changed) this.emitEvent(Op.EVENT_STORAGE_CHANGE, newAttribs);
    }

    /* minimalcore:end */

    isSubPatchOp()
    {
        if (this.patchId && this.storage) return (this.storage.subPatchVer || this.storage.blueprintVer || 0);
        return false;
    }

    /**
     * setUiAttrib
     * @param {OpUiAttribs} newAttribs, e.g. {"attrib":value}
     * @example
     * op.setUiAttrib({"extendTitle":str});
     */
    setUiAttrib(newAttribs)
    {
        this._setUiAttrib(newAttribs);
    }

    /**
     * @param {OpUiAttribs} a
     */
    setUiAttribs(a)
    {
        this._setUiAttrib(a);
    }

    /* minimalcore:start */
    /**
     * @deprecated
     * @param {OpUiAttribs} a
     */
    uiAttr(a)
    {
        this._setUiAttrib(a);
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {any[]} values
     * @param {string} v
     * @param {boolean} noindex
     */
    inValueSelect(name, values, v, noindex)
    {
        return this.inDropDown(name, values, v, noindex);
    }

    /**
     *
     * @deprecated
     * @param {string} name
     * @param {number} v
     */
    inValueInt(name, v)
    {
        return this.inInt(name, v);
    }

    /**
     * @deprecated
     * @param {string} name
     */
    outFunction(name)
    {
        return this.outTrigger(name);
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {number} v
     */
    outValue(name, v)
    {
        return this.outNumber(name, v);
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {boolean} v
     */
    outValueBool(name, v)
    {
        return this.outBool(name, v);
    }

    /**
     * deprecated create output boolean port
     * @deprecated
     * @param {String} name
     * @param {boolean} v default value
     * @return {Port} created port
     */
    outBool(name, v)
    {
        // old: use outBoolNum
        const p = this.addOutPort(
            this.newPort(this, name, Port.TYPE_VALUE, {
                "display": "bool"
            })
        );
        if (v !== undefined) p.set(v);
        else p.set(0);
        return p;
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {string} v
     */
    outValueString(name, v)
    {
        const p = this.addOutPort(
            this.newPort(this, name, Port.TYPE_VALUE, {
                "type": "string"
            })
        );
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {any} filter
     * @param {any} options
     * @param {any} v
     */
    inDynamic(name, filter, options, v)
    {
        const p = this.newPort(this, name, Port.TYPE_DYNAMIC, options);

        p.shouldLink = () =>
        {
            if (filter && Array.isArray(filter)) return false; // types do not match
            return true; // no filter set
        };

        this.addInPort(p);
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /* minimalcore:end */

    /**
     * @TODO  move to ui extend class.....
     * @param {OpUiAttribs} newAttribs
     */
    _setUiAttrib(newAttribs)
    {

        /* minimalcore:start */
        if (!newAttribs) return;

        if (typeof newAttribs != "object") this.#log.error("op.uiAttrib attribs are not of type object");
        if (!this.uiAttribs) this.uiAttribs = {};

        let changed = false;
        const translateChanged =
            newAttribs.hasOwnProperty("translate") &&
            (
                !this.uiAttribs.translate ||
                !newAttribs.translate ||
                this.uiAttribs.translate.x != newAttribs.translate.x ||
                this.uiAttribs.translate.y != newAttribs.translate.y
            );
        const emitMove = CABLES.UI && translateChanged;

        if (newAttribs.hasOwnProperty("title") && newAttribs.title != this.uiAttribs.title)
        {
            this.uiAttribs.title = newAttribs.title;
            changed = true;
        }

        if (newAttribs.hasOwnProperty("disabled"))
        {
            changed = true;
            this.setEnabled(!newAttribs.disabled);
        }

        for (const p in newAttribs)
        {
            if (p == "translate")
            {
                if (translateChanged) changed = true;
            }
            else if (this.uiAttribs[p] != newAttribs[p]) changed = true;
            this.uiAttribs[p] = newAttribs[p];
        }

        if (this.uiAttribs.hasOwnProperty("vizLayerMaxZoom") && this.uiAttribs.vizLayerMaxZoom == false) delete this.uiAttribs.vizLayerMaxZoom;
        if (this.uiAttribs.hasOwnProperty("highlighted") && this.uiAttribs.highlighted == false) delete this.uiAttribs.highlighted;
        if (this.uiAttribs.hasOwnProperty("highlightedMore") && this.uiAttribs.highlightedMore == false) delete this.uiAttribs.highlightedMore;
        if (this.uiAttribs.hasOwnProperty("selected") && this.uiAttribs.selected == false) delete this.uiAttribs.selected;
        if (this.uiAttribs.hasOwnProperty("selected")) changed = true;

        if (changed)
        {
            this.emitEvent(Op.EVENT_UIATTR_CHANGE, newAttribs);
            this.patch.emitEvent("onUiAttribsChange", this, newAttribs);
        }

        if (emitMove) this.emitEvent("move");

        /* minimalcore:end */

    }

    getName()
    {
        return this.#shortOpName;
    }

    /**
     * @param {Port} p
     */
    addOutPort(p)
    {
        p.direction = Port.DIR_OUT;
        if (p.op != this) this.#log.error("port op is not this...");
        // p._op = this; // remove if above does never happen....

        this.portsOut.push(p);
        this.emitEvent(Op.EVENT_PORT_ADD, p);
        return p;
    }

    /* minimalcore:start */
    hasDynamicPort()
    {
        let i = 0;
        for (i = 0; i < this.portsIn.length; i++)
        {
            if (this.portsIn[i].type == Port.TYPE_DYNAMIC) return true;
            if (this.portsIn[i].getName() == "dyn") return true;
        }
        for (i = 0; i < this.portsOut.length; i++)
        {
            if (this.portsOut[i].type == Port.TYPE_DYNAMIC) return true;
            if (this.portsOut[i].getName() == "dyn") return true;
        }

        return false;
    }

    /* minimalcore:end */

    /**
     * @param {any | Port | MultiPort} p
     * @param {Port} [afterPort] insert the port after given port
     */
    addInPort(p, afterPort)
    {
        p.direction = Port.DIR_IN;
        // p._op = this;

        if (!afterPort)
        {
            this.portsIn.push(p);
        }
        else
        {
            const idx = this.portsIn.indexOf(afterPort);
            this.portsIn.splice(idx + 1, 0, p);
        }
        this.emitEvent(Op.EVENT_PORT_ADD, p);

        return p;
    }

    /**
     *
     * @param {string} name
     * @param {string} v
     */
    inFunction(name, v)
    {
        return this.inTrigger(name, v);
    }

    /**
     * create a trigger input port
     * @param {String} name
     * @param {any} v
     * @return {Port} created port
     *
     */
    inTrigger(name, v)
    {
        const p = this.addInPort(this.newPort(this, name, Port.TYPE_FUNCTION));
        if (v !== undefined)
        {
            console.log("why trigger setvalue?");
            p.set(v);
        }
        return p;
    }

    /**
     * create multiple UI trigger buttons
     * @param {String} name
     * @param {Array} v
     * @return {Port} created port
     */
    inTriggerButton(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_FUNCTION, {
                "display": "button"
            })
        );
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * @param {string} name
     * @param {any} v
     */
    inUiTriggerButtons(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_FUNCTION, {
                "display": "buttons"
            })
        );
        if (v !== undefined) p.set(v);
        return p;
    }

    /* minimalcore:start */
    /**
     * @deprecated
     * @param {string} name
     * @param {number} [v]
     */
    inValueFloat(name, v)
    {
        return this.inFloat(name, v);
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {number} v
     */
    inValue(name, v)
    {
        return this.inFloat(name, v);
    }

    /**
     * @deprecated
     * @param {string} name
     * @param {number | boolean} v
     */
    inValueBool(name, v)
    {
        return this.inBool(name, v);
    }

    /* minimalcore:end */

    /**
     * create a number value input port
     * @param {String} name
     * @param {Number} v
     * @return {Port} created port
     */
    inFloat(name, v)
    {
        const p = this.addInPort(this.newPort(this, name, Port.TYPE_VALUE));

        p.setInitialValue(v);

        return p;
    }

    /**
     * create a boolean input port, displayed as a checkbox
     * @param {String} name
     * @param {Boolean|number} v
     * @return {Port} created port
     */
    inBool(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_NUMBER, {
                "display": "bool"
            })
        );

        if (v === true)v = 1;
        if (v === false)v = 0;
        p.setInitialValue(v);

        return p;
    }

    /**
     * @param {string} name
     * @param {number} type
     */
    inMultiPort(name, type, uiAttrs)
    {
        const attrs =
            {
                "addPort": true,
                "hidePort": true
            };

        const p = new MultiPort(this, name, type, Port.DIR_IN, attrs, uiAttrs);

        p.ignoreValueSerialize = true;

        this.addInPort(p);
        p.initPorts();

        return p;
    }

    /**
     * @param {string} name
     * @param {number} type
     * @param {PortUiAttribs} uiAttrs
     */
    inMultiPort2(name, type, uiAttrs, minNum = 2)
    {
        const attrs =
            {
                "addPort": true,
                "hidePort": true
            };

        const p = new MultiPort2(this, name, type, Port.DIR_IN, attrs, uiAttrs, minNum);
        p.ignoreValueSerialize = true;

        this.addInPort(p);
        p.initPorts();

        return p;
    }

    /**
     * @param {string} name
     * @param {number} type
     */
    outMultiPort(name, type, uiAttribsPort = {})
    {
        const p = new MultiPort(
            this,
            name,
            type,
            Port.DIR_OUT,
            {
                "display": "multiport",
                "hidePort": true
            },
            uiAttribsPort
        );
        p.ignoreValueSerialize = true;

        this.addOutPort(p);
        p.initPorts();

        return p;
    }

    /**
     * @param {string} name
     * @param {number} type
     */
    outMultiPort2(name, type, uiAttribsPort = {}, minNum = 2)
    {
        const p = new MultiPort2(
            this,
            name,
            type,
            Port.DIR_OUT,
            {
                "display": "multiport",
                "hidePort": true
            },
            uiAttribsPort,
            minNum
        );
        p.ignoreValueSerialize = true;

        this.addOutPort(p);
        p.initPorts();

        return p;
    }

    /**
     * @param {string} name
     * @param {string} v
     */
    inValueString(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "type": "string"
            })
        );
        p.value = "";

        p.setInitialValue(v);
        return p;
    }

    /**
     * create a String value input port
     * @param {String} name
     * @param {String} v default value
     * @return {Port} created port
     */
    inString(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "type": "string"
            })
        );
        v = v || "";

        p.setInitialValue(v);
        return p;
    }

    // /**
    //  * create a String value input port displayed as TextArea
    //  * @memberof Op
    //  * @param {String} name
    //  * @param {String} v default value
    //  * @return {Port} created port
    //  */
    // inValueText(name, v)
    // {
    //     const p = this.addInPort(
    //         this.newPort(this, name, Port.TYPE_VALUE, {
    //             "type": "string",
    //             "display": "text"
    //         })
    //     );
    //     p.value = "";

    //     p.setInitialValue(v);

    //     /*
    //      * if (v !== undefined)
    //      * {
    //      *     p.set(v);
    //      *     p.defaultValue = v;
    //      * }
    //      */
    //     return p;
    // }

    /**
     * @param {string} name
     * @param {string} v
     */
    inTextarea(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "type": "string",
                "display": "text"
            })
        );
        p.value = "";
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create a String value input port displayed as editor
     * @param {String} name
     * @param {String} v default value
     * @param {String} syntax language
     * @param {Boolean} hideFormatButton
     * @return {Port} created port
     */
    inStringEditor(name, v, syntax, hideFormatButton = true)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "type": "string",
                "display": "editor",
                "editShortcut": true,
                "editorSyntax": syntax,
                "hideFormatButton": hideFormatButton
            }));

        p.value = "";
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     *
     * @param {string} name
     * @param {String} v
     * @param {String} syntax
     */
    inValueEditor(name, v, syntax, hideFormatButton = true)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_NUMBER, {
                "type": "string",
                "display": "editor",
                "editorSyntax": syntax,
                "hideFormatButton": hideFormatButton
            })
        );
        p.value = "";
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create a string select box
     * @param {String} name
     * @param {Array} values
     * @param {String} v default value
     * @param {boolean} [noindex]
     * @return {Port} created port
     */
    inDropDown(name, values, v, noindex)
    {
        let p = null;
        if (!noindex)
        {
            const indexPort = this.newPort(this, name + " index", Port.TYPE_NUMBER, {
                "increment": "integer",
                "hideParam": true
            });
            const n = this.addInPort(indexPort);

            if (values) for (let i = 0; i < values.length; i++) values[i] = String(values[i]);

            const valuePort = new SwitchPort(
                this,
                name,
                Port.TYPE_STRING,
                {
                    "display": "dropdown",
                    "hidePort": true,
                    "type": "string",
                    "values": values
                },
                n
            );

            valuePort.indexPort = indexPort;

            valuePort.on("change", (/** @type {any} */ val, /** @type {Port} */ thePort) =>
            {
                if (!thePort.indexPort.isLinked() && thePort.uiAttribs.values)
                {
                    const idx = thePort.uiAttribs.values.indexOf(val);
                    if (idx > -1) thePort.indexPort.set(idx);
                }
            });

            indexPort.on(Port.EVENT_LINK_CHANGED, () =>
            {
                valuePort.setUiAttribs({ "greyout": indexPort.isLinked() });
                valuePort.forceChange();
            });

            p = this.addInPort(valuePort);

            if (v !== undefined)
            {
                p.set(v);
                const index = values.findIndex((item) => { return item == v; });
                n.setValue(index);
                p.defaultValue = v;
                n.defaultValue = index;
            }
        }
        else
        {
            const valuePort = this.newPort(this, name, Port.TYPE_STRING, {
                "display": "dropdown",
                "hidePort": true,
                "type": "string",
                "values": values
            });

            p = this.addInPort(valuePort);
        }

        return p;
    }

    /**
     * create a string switch box
     * @param {String} name
     * @param {Array} values
     * @param {String} v default value
     * @param {boolean} noindex
     * @return {Port} created port
     */
    inSwitch(name, values, v, noindex)
    {
        let p = null;
        if (!noindex)
        {
            if (!v)v = values[0];
            const indexPort = this.newPort(this, name + " index", Port.TYPE_VALUE, {
                "increment": "integer",
                "values": values,
                "hideParam": true
            });
            const n = this.addInPort(indexPort);

            if (values) for (let i = 0; i < values.length; i++) values[i] = String(values[i]);

            const switchPort = new SwitchPort(
                this,
                name,
                Port.TYPE_STRING,
                {
                    "display": "switch",
                    "hidePort": true,
                    "type": "string",
                    "values": values
                },
                n
            );

            switchPort.indexPort = indexPort;

            switchPort.on("change", (val, thePort) =>
            {
                if (!thePort.indexPort.isLinked() && thePort.uiAttribs.values)
                {
                    const idx = thePort.uiAttribs.values.indexOf(val);
                    if (idx > -1) thePort.indexPort.set(idx);
                }
            });
            p = this.addInPort(switchPort);

            indexPort.on(Port.EVENT_LINK_CHANGED, () =>
            {
                switchPort.setUiAttribs({ "greyout": indexPort.isLinked() });
                switchPort.forceChange();
            });

            if (v !== undefined)
            {
                p.set(v);
                const index = values.findIndex((item) => { return item == v; });
                n.setValue(index);
                p.defaultValue = v;
                n.defaultValue = index;
            }
        }
        else
        {
            const switchPort = this.newPort(this, name, Port.TYPE_STRING, {
                "display": "switch",
                "hidePort": true,
                "type": "string",
                "values": values
            });
            p = this.addInPort(switchPort);
        }

        return p;
    }

    /**
     * create a integer input port
     * @param {String} name
     * @param {number} v default value
     * @return {Port} created port
     */
    inInt(name, v)
    {
        // old
        const p = this.addInPort(this.newPort(this, name, Port.TYPE_VALUE, { "increment": "integer" }));
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create a file/URL input port
     * @param {String} name
     * @param {String} filter
     * @param {String} v
     * @return {Port} created port
     */
    inFile(name, filter, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_VALUE, {
                "display": "file",
                "type": "string",
                "filter": filter
            })
        );
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create a file/URL input port
     * @param {String} name
     * @param {String} filter
     * @param {String} v
     * @return {Port} created port
     */
    inUrl(name, filter, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "display": "file",
                "type": "string",
                "filter": filter
            })
        );
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create a texture input port
     * @param {String} name
     * @param {any} v
     * @return {Port} created port
     */
    inTexture(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_OBJECT, {
                "display": "texture",
                "objType": "texture",
                "preview": true
            })
        );
        p.ignoreValueSerialize = true;
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * create a object input port
     * @param {String} name
     * @param {Object} v
     * @param {String} objType
     * @return {Port} created port
     */
    inObject(name, v, objType)
    {
        const p = this.addInPort(this.newPort(this, name, Port.TYPE_OBJECT, { "objType": objType }));
        p.ignoreValueSerialize = true;

        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * @param {string} name
     * @param {string} v
     */
    inGradient(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "display": "gradient"
            })
        );
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * @param {string} name
     * @param {string} v
     */
    inCurve(name, v)
    {
        const p = this.addInPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "display": "curve"
            })
        );
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * @param {Port} p
     * returns {number}
     */
    getPortVisibleIndex(p)
    {
        let ports = this.portsIn;
        if (p.direction == Port.DIR_OUT)ports = this.portsOut;

        let index = 0;
        for (let i = 0; i < ports.length; i++)
        {
            if (ports[i].uiAttribs.hidePort) continue;
            index++;
            if (ports[i] == p) return index;
        }
    }

    /**
     * create a array input port
     * @param {String} name
     * @param {Array|Number} v
     * @param {Number} _stride
     * @return {Port} created port
     */
    inArray(name, v = undefined, _stride = undefined)
    {
        let stride = _stride;
        // @ts-ignore
        if (!_stride && CABLES.isNumeric(v))stride = v;

        const p = this.addInPort(this.newPort(this, name, Port.TYPE_ARRAY, { "stride": stride }));

        if (v !== undefined && (Array.isArray(v) || v == null)) p.set(v);

        return p;
    }

    /**
     * create a value slider input port
     * @param {String} name
     * @param {number} v
     * @param {number} min
     * @param {number} max
     * @return {Port} created port
     */
    inFloatSlider(name, v, min, max)
    {
        const uiattribs = { "display": "range" };

        if (min != undefined && max != undefined)
        {
            uiattribs.min = min;
            uiattribs.max = max;
        }

        const p = this.addInPort(this.newPort(this, name, Port.TYPE_VALUE, uiattribs));
        if (v !== undefined)
        {
            p.set(v);
            p.defaultValue = v;
        }
        return p;
    }

    /**
     * create output trigger port
     * @param {String} name
     * @return {Port} created port
     */
    outTrigger(name)
    {
        const p = this.addOutPort(this.newPort(this, name, Port.TYPE_FUNCTION));
        // if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * create output value port
     * @param {String} name
     * @param {number} v default value
     * @return {Port} created port
     */
    outNumber(name, v)
    {
        const p = this.addOutPort(this.newPort(this, name, Port.TYPE_VALUE));
        if (v !== undefined) p.set(v);
        return p;
    }

    /**
     * create output boolean port,value will be converted to 0 or 1
     * @param {String} name
     * @param {string | number | boolean | any[]} [v]
     * @return {Port} created port
     */
    outBoolNum(name, v)
    {
        const p = this.addOutPort(
            this.newPort(this, name, Port.TYPE_VALUE, {
                "display": "boolnum"
            })
        );

        p.set = function (b)
        {
            this.setValue(b ? 1 : 0);
        }.bind(p);

        if (v !== undefined) p.set(v);
        else p.set(0);

        return p;
    }

    /**
     * create output string port
     * @param {string} name
     * @param {String} v
     * @return {Port} created port
     * @param {string} syntax
     */
    outString(name, v, syntax)
    {
        const p = this.addOutPort(
            this.newPort(this, name, Port.TYPE_STRING, {
                "type": "string", "editorSyntax": syntax

            })
        );
        if (v !== undefined) p.set(v);
        else p.set("");
        return p;
    }

    /**
     * create output object port
     * @param {String} name
     * @return {Port} created port
     * @param {object} v
     * @param {string} objType
     */
    outObject(name, v, objType)
    {
        const p = this.addOutPort(this.newPort(this, name, Port.TYPE_OBJECT, { "objType": objType || null }));
        p.set(v || null);
        p.ignoreValueSerialize = true;
        return p;
    }

    /**
     * create output array port
     * @param {String} name
     * @return {Port} created port
     * @param {array|number} v
     * @param {number} stride
     */
    outArray(name, v, stride)
    {
        if (!stride && CABLES.isNumeric(v))stride = v;
        const p = this.addOutPort(this.newPort(this, name, Port.TYPE_ARRAY, { "stride": stride }));
        if (v !== undefined && (Array.isArray(v) || v == null)) p.set(v);

        p.ignoreValueSerialize = true;
        return p;
    }

    /**
     * create output texture port
     * @abstract
     * @param {String} name
     * @return {Port} created port
     * @param {any} v
     */
    outTexture(name, v)
    {
        // overwrite in gui...
        return null;
    }

    outScopeArea()
    {
        // FOR SCOPE START OP

        this.setUiAttrib({ "scopeArea": true });
        const outScope = this.outObject("areaScopeBegin", null, "areaScope");
        // outScope.setUiAttribs({ "hidePort": true, "hideParam": true });

        outScope.onLinkChanged = () =>
        {

            this.tempData.scopeAreaEndOp = null;
            if (outScope.isLinked())
            {
                const otherPort = outScope.links[0].getOtherPort(outScope);
                otherPort.op.getPortByName("areaScopeEnd");

                this.tempData.scopeAreaEndOp = otherPort.op;
                otherPort.op.tempData.scopeAreaStartOp = this;

                this.setUiError("noscopelink", null);
            }
            else
            {
                this.setUiError("noscopelink", "scope out should be linked");
            }
        };
        return outScope;

    }

    inScopeArea()
    {
        // FOR SCOPE END OP
        this.setUiAttribs({ "moveableOnlyY": true });

        return this.inObject("areaScopeEnd", null, "areaScope");
    }

    removeLinks()
    {
        for (let i = 0; i < this.portsIn.length; i++) this.portsIn[i].removeLinks();
        for (let i = 0; i < this.portsOut.length; i++) this.portsOut[i].removeLinks();
    }

    /**
     * @returns {SerializedOp}
     */
    getSerialized()
    {

        // @TODO should be move to extend...

        /* minimalcore:start */
        /** @type {SerializedOp} */
        const opObj = {};

        if (this.opId) opObj.opId = this.opId;
        if (this.patch.storeObjNames) opObj.objName = this.objName;

        opObj.id = this.id;
        opObj.attribs = cloneObject(this.attribs) || {};
        opObj.uiAttribs = cloneObject(this.uiAttribs) || {};

        if (this.storage && Object.keys(this.storage).length > 0) opObj.storage = structuredClone(this.storage);
        if (this.uiAttribs.hasOwnProperty("working") && this.uiAttribs.working == true) delete this.uiAttribs.working;
        if (opObj.uiAttribs.hasOwnProperty("uierrors")) delete opObj.uiAttribs.uierrors;
        if (opObj.uiAttribs.hasOwnProperty("highlighted")) delete opObj.uiAttribs.highlighted;
        if (opObj.uiAttribs.hasOwnProperty("highlightedMore")) delete opObj.uiAttribs.highlightedMore;
        if (opObj.uiAttribs.hasOwnProperty("heatmapIntensity")) delete opObj.uiAttribs.heatmapIntensity;

        if (opObj.uiAttribs.title === "") delete opObj.uiAttribs.title;
        if (opObj.uiAttribs.color === null) delete opObj.uiAttribs.color;
        if (opObj.uiAttribs.comment === null) delete opObj.uiAttribs.comment;

        if (opObj.uiAttribs.title == this.#shortOpName ||
            (this.uiAttribs.title || "").toLowerCase() == this.#shortOpName.toLowerCase()) delete opObj.uiAttribs.title;

        opObj.portsIn = [];
        opObj.portsOut = [];

        for (let i = 0; i < this.portsIn.length; i++)
        {
            // this.getPortByName(this.portsIn[i].name);

            const s = this.portsIn[i].getSerialized();
            if (s) opObj.portsIn.push(s);
        }

        for (let i = 0; i < this.portsOut.length; i++)
        {
            const s = this.portsOut[i].getSerialized();
            if (s) opObj.portsOut.push(s);
        }

        if (opObj.portsIn.length == 0) delete opObj.portsIn;
        if (opObj.portsOut.length == 0) delete opObj.portsOut;
        cleanJson(opObj);

        return opObj;

        /* minimalcore:end */
    }

    /**
     * @param {number} type
     */
    getFirstOutPortByType(type)
    {
        for (let i = 0; i < this.portsOut.length; i++)
            if (this.portsOut[i].type == type) return this.portsOut[i];
    }

    /**
     * @param {number} type
     */
    getFirstInPortByType(type)
    {
        for (let i = 0; i < this.portsIn.length; i++)
            if (this.portsIn[i].type == type) return this.portsIn[i];
    }

    /**
     * return port by the name portName
     * @param {String} name
     * @param {boolean} [lowerCase]
     * @return {Port}
     */
    getPort(name, lowerCase = false)
    {
        return this.getPortByName(name, lowerCase);
    }

    /**
     * @param {string} name
     * @param {boolean} [lowerCase]
     * @returns {Port}
     */
    getPortByName(name, lowerCase = false)
    {
        if (lowerCase)
        {
            for (let ipi = 0; ipi < this.portsIn.length; ipi++)
                if (this.portsIn[ipi].getName().toLowerCase() == name || this.portsIn[ipi].id.toLowerCase() == name)
                    return this.portsIn[ipi];

            for (let ipo = 0; ipo < this.portsOut.length; ipo++)
                if (this.portsOut[ipo].getName().toLowerCase() == name || this.portsOut[ipo].id.toLowerCase() == name)
                    return this.portsOut[ipo];
        }
        else
        {
            for (let ipi = 0; ipi < this.portsIn.length; ipi++)
                if (this.portsIn[ipi].getName() == name || this.portsIn[ipi].id == name)
                    return this.portsIn[ipi];

            for (let ipo = 0; ipo < this.portsOut.length; ipo++)
                if (this.portsOut[ipo].getName() == name || this.portsOut[ipo].id == name)
                    return this.portsOut[ipo];
        }
    }

    /**
     * return port by the name id
     * @param {String} id
     * @return {Port}
     */
    getPortById(id)
    {
        for (let ipi = 0; ipi < this.portsIn.length; ipi++) if (this.portsIn[ipi].id == id) return this.portsIn[ipi];
        for (let ipo = 0; ipo < this.portsOut.length; ipo++) if (this.portsOut[ipo].id == id) return this.portsOut[ipo];
    }

    updateAnims()
    {
        if (this.hasAnimPort)
            for (let i = 0; i < this.portsIn.length; i++) this.portsIn[i].updateAnim();
    }

    log()
    {
        this.#log.log(...arguments);
    }

    logError()
    {
        this.#log.error(...arguments);
    }

    logWarn()
    {
        this.#log.warn(...arguments);
    }

    logVerbose()
    {
        this.#log.verbose(...arguments);
    }

    /* minimalcore:start */

    /**
     * @deprecated
     */
    error()
    {
        this.#log.error(...arguments);
    }

    /**
     * @deprecated
     */
    warn()
    {
        this.#log.warn(...arguments);
    }

    /**
     * @deprecated
     */
    verbose()
    {
        this.#log.verbose(...arguments);
    }

    /* minimalcore:end */
    cleanUp()
    {

        /* minimalcore:start */
        this.#disposeStackCopies();

        for (let i = 0; i < this.portsIn.length; i++)
            this.portsIn[i].setAnimated(false);

        // if (this.onAnimFrame) this.patch.removeOnAnimFrame(this);

    /* minimalcore:end */
    }

    /**
     * @deprecated old instancing, always false
     * @param {Port} _triggerPort
     */
    instanced(_triggerPort)
    {
        return false;
    }

    /**
     * stacked ops run a hidden copy per loop iteration, the op itself runs index 0. only in stacking areas, no animated ports
     * @param {boolean} stacked
     * @param {boolean} [updateCopies] false while loading
     * @returns {boolean} false if the op can not be stacked
     */
    setStacked(stacked, updateCopies = true)
    {
        if (stacked == this.isStacked) return true;

        if (stacked)
        {
            if (this.hasAnimatedPorts() || !this.canHaveStackCopies()) return false;
            this.attribs.stacked = true;
            this.#stackCopies = new Map();
            this.isStacked = true;
            if (updateCopies) this.updateStackCopies();
            if (!this.isStacked) return false;
        }
        else
        {
            delete this.attribs.stacked;
            this.#disposeStackCopies();
            this.isStacked = false;
        }
        this.emitEvent(Op.EVENT_STACKED_CHANGED, stacked);
        return true;
    }

    /**
     * subpatch ops can only be stacked if they load their own contents ("bp2sub_" ids, like saving assumes), otherwise copies would be empty
     */
    canHaveStackCopies()
    {
        if (!this.patchId) return true;
        return String(this.patchId.get()).indexOf("bp2sub_") == 0;
    }

    hasAnimatedPorts()
    {
        for (let i = 0; i < this.portsIn.length; i++) if (this.portsIn[i].isAnimated()) return true;
        return false;
    }

    /**
     * @param {string} key
     * @returns {boolean} true for the key the head runs, e.g. "0" or "0/0"
     */
    static isHeadStackKey(key)
    {
        return /^0(\/0)*$/.test(key);
    }

    /**
     * matches the copies to the loop counts of the stacking area, unstacks outside of it
     */
    updateStackCopies()
    {
        if (!this.isStacked) return;

        const keys = this.patch.getStackKeys(this);
        if (!keys || this.hasAnimatedPorts() || !this.canHaveStackCopies())
        {
            this.setStacked(false);
            return;
        }

        const keep = new Set(keys);
        const remove = [];
        this.#stackCopies.forEach((copy, key) => { if (!keep.has(key)) remove.push(key); });
        for (let i = 0; i < remove.length; i++) this.#disposeStackCopy(remove[i]);

        for (let i = 0; i < keys.length; i++) this.getStackCopy(keys[i]);
        this.emitEvent(Op.EVENT_STACK_COPIES_CHANGED, this.getNumStacks());
    }

    /**
     * stacking area ops: update copies of stacked ops in the area
     * @param {number} [depth]
     */
    updateAreaStacks(depth = 0)
    {
        if (!this.attribs.areaId || depth > Op.MAX_STACK_DEPTH) return;

        const ops = this.patch.getOpsByArea(this.attribs.areaId);
        for (let i = 0; i < ops.length; i++)
        {
            if (ops[i] == this) continue;
            if (ops[i].isStacked) ops[i].updateStackCopies();
            if (ops[i].uiAttribs.allowStacking) ops[i].updateAreaStacks(depth + 1);
        }
    }

    /**
     * @param {string} key
     * @returns {Op} the op running this key, null if there is none
     */
    findStackCopy(key)
    {
        if (!this.#stackCopies) return null;
        if (Op.isHeadStackKey(key)) return this;
        return this.#stackCopies.get(key) || null;
    }

    getStackCopyKeys()
    {
        if (!this.#stackCopies) return [];
        return Array.from(this.#stackCopies.keys());
    }

    /**
     * @returns {number} copies plus the head
     */
    getNumStacks()
    {
        if (!this.#stackCopies) return 0;
        return this.#stackCopies.size + 1;
    }

    /**
     * creates the copy if needed, only called for keys of the stacking area
     * @param {string} key
     * @returns {Op}
     */
    getStackCopy(key)
    {
        if (Op.isHeadStackKey(key)) return this;

        let copy = this.#stackCopies.get(key);
        if (copy) return copy;

        copy = this.patch.createStackCopy(this);
        if (!copy) return null;

        copy.stackKey = key;
        copy.stackKeyIndices = key.split("/").map(Number);
        this.#stackCopies.set(key, copy);

        for (let i = 0; i < this.portsOut.length; i++)
        {
            const p = copy.getPortByName(this.portsOut[i].name);
            if (p) p.proxyPort = this.portsOut[i];
        }

        for (let i = 0; i < this.portsIn.length; i++)
        {
            const headPort = this.portsIn[i];
            if (headPort.type == Port.TYPE_FUNCTION) continue;
            const p = copy.getPortByName(headPort.name);
            if (p) p.set(this.#getStackInputValue(headPort, key, headPort.value));
        }

        if (copy.onLoaded) copy.onLoaded();

        for (let i = 0; i < copy.portsOut.length; i++)
        {
            const p = copy.portsOut[i];
            if (p.proxyPort && p.type != Port.TYPE_FUNCTION && p.value !== null && p.value !== undefined) p.forwardToProxy();
        }
        return copy;
    }

    /**
     * input value for a copy: from the same key of a linked stacked op, otherwise v
     * @param {Port} headPort
     * @param {string} key
     * @param {any} v
     */
    #getStackInputValue(headPort, key, v)
    {
        if (headPort.links.length == 0) return v;

        const outPort = headPort.links[0].getOtherPort(headPort);
        if (!outPort || !outPort.op.isStacked) return v;

        const upstream = outPort.op.findStackCopy(key);
        if (!upstream) return v;

        const p = upstream.getPortByName(outPort.name);
        if (!p) return v;
        return p.value;
    }

    /**
     * @param {Port} headPort
     * @returns {Port} port of the copy for the current loop key, null if there is no copy
     */
    getStackCopyPort(headPort)
    {
        const copy = this.findStackCopy(this.patch.getLoopKey());
        if (!copy) return null;
        return copy.getPortByName(headPort.name);
    }

    /**
     * value at a head input: in a loop to the copy of the current key (dropped if it does not exist yet), outside loops to the head and all copies
     * @param {Port} headPort
     * @param {any} v
     * @returns {boolean} true if the head must ignore it
     */
    routeStackedValue(headPort, v)
    {
        const patch = this.patch;
        if (!patch.isInLoop())
        {
            this.#stackCopies.forEach((copy, key) =>
            {
                const p = copy.getPortByName(headPort.name);
                if (p) p.set(this.#getStackInputValue(headPort, key, v));
            });
            return false;
        }
        if (patch.isHeadLoopKey()) return false;

        const p = this.getStackCopyPort(headPort);
        if (p) p.set(v);
        return true;
    }

    /**
     * trigger at a head input: in a loop to the copy of the current key, outside loops to the head and all copies
     * @param {Port} headPort
     * @param {string} [name]
     * @returns {boolean} true if the head must ignore it
     */
    routeStackedTrigger(headPort, name)
    {
        const patch = this.patch;
        if (!patch.isInLoop())
        {
            this.#stackCopies.forEach((copy) =>
            {
                const p = copy.getPortByName(headPort.name);
                if (p) p._onTriggered(name);
            });
            return false;
        }
        if (patch.isHeadLoopKey()) return false;

        const p = this.getStackCopyPort(headPort);
        if (p) p._onTriggered(name);
        return true;
    }

    /**
     * @param {string} key
     */
    #disposeStackCopy(key)
    {
        const copy = this.#stackCopies.get(key);
        if (!copy) return;

        copy.emitEvent("delete", copy);
        if (copy.onDelete) copy.onDelete();
        copy.cleanUp();
        this.patch.removeOnAnimFrame(copy);
        this.#stackCopies.delete(key);
    }

    /**
     * in loops stack instances send their cached output values before they trigger,
     * so ops below get the values of the current iteration, also when the op did not set them again
     */
    resendStackOutputs()
    {
        for (let i = 0; i < this.portsOut.length; i++)
        {
            const p = this.portsOut[i];
            if (p.type == Port.TYPE_FUNCTION || p.value === null || p.value === undefined) continue;
            if (p.proxyPort) p.forwardToProxy();
            else for (let j = 0; j < p.links.length; j++) p.links[j].setValue();
        }
    }

    #disposeStackCopies()
    {
        if (!this.#stackCopies) return;

        const keys = Array.from(this.#stackCopies.keys());
        for (let i = 0; i < keys.length; i++) this.#disposeStackCopy(keys[i]);
        this.emitEvent(Op.EVENT_STACK_COPIES_CHANGED, 0);
    }

    // setValues(obj)
    // {
    //     for (const i in obj)
    //     {
    //         const port = this.getPortByName(i);
    //         if (port) port.set(obj[i]);
    //         else this._log.warn("op.setValues: port not found:", i);
    //     }
    // }

    /**
     * return true if op has this error message id
     * @param {String} id
     * @returns {Boolean} - has id
     */
    hasUiError(id)
    {

        /* minimalcore:start */
        return this.uiErrors.hasOwnProperty(id) && this.uiErrors[id];

        /* minimalcore:end */
    }

    /**
     * show op error message - set message to null to remove error message
     * @param {string} _id error id
     * @param {string} _txt text message
     * @param {number} _level level
     */
    setUiError(_id, _txt, _level = 2, _options = {})
    {
        // const a = { "_txt": _txt };
        // overwritten in ui: core_extend_op
        if (_level >= 3)showUiErrors(this, _id, _txt, _level, _options);
    }

    /**
     * enable/disable op
     * @function
     * @param {boolean} b
     */
    setEnabled(b)
    {
        this.enabled = b;
        this.emitEvent("onEnabledChange", b);
    }

    /**
     * organize ports into a group
     * @function
     * @param {String} name
     * @param {Array} ports
     */
    setPortGroup(name, ports)
    {

        /* minimalcore:start */
        for (let i = 0; i < ports.length; i++)
        {
            if (ports[i])
                if (ports[i].setUiAttribs) ports[i].setUiAttribs({ "group": name });
                else this.#log.error("setPortGroup: invalid port!");
        }

        /* minimalcore:end */
    }

    /**
     * visually indicate ports that they are coordinate inputs
     * @function
     * @param {Port} px
     * @param {Port} py
     * @param {Port} pz
     */
    setUiAxisPorts(px, py, pz)
    {

        /* minimalcore:start */
        if (px) px.setUiAttribs({ "axis": "X" });
        if (py) py.setUiAttribs({ "axis": "Y" });
        if (pz) pz.setUiAttribs({ "axis": "Z" });

        /* minimalcore:end */
    }

    /**
     * remove port from op
     * @param {Port} port to remove
     */
    removePort(port)
    {
        for (let ipi = 0; ipi < this.portsIn.length; ipi++)
        {
            if (this.portsIn[ipi] == port)
            {
                this.portsIn.splice(ipi, 1);
                this.emitEvent(Op.EVENT_UIATTR_CHANGE, {});
                this.emitEvent(Op.EVENT_PORT_REMOVED, {});
                return;
            }
        }
        for (let ipi = 0; ipi < this.portsOut.length; ipi++)
        {
            if (this.portsOut[ipi] == port)
            {
                this.portsOut.splice(ipi, 1);
                this.emitEvent(Op.EVENT_UIATTR_CHANGE, {});
                this.emitEvent(Op.EVENT_PORT_REMOVED, {});
                return;
            }
        }
    }

    /**
     * show a warning of this op is not a child of parentOpName
     * @function
     * @param {String} parentOpName
     */
    toWorkNeedsParent(parentOpName)
    {

        /* minimalcore:start */
        this.linkTimeRules.needsParentOp = parentOpName;

        /* minimalcore:end */
    }

    /**
     * show a warning of this op is a child of parentOpName
     * @param {String} parentOpName
     * @param {number} type
     */
    toWorkShouldNotBeChild(parentOpName, type)
    {

        /* minimalcore:start */
        if (!this.patch.isEditorMode()) return;
        this.linkTimeRules.forbiddenParent = parentOpName;
        if (type != undefined) this.linkTimeRules.forbiddenParentType = type;

        /* minimalcore:end */
    }

    toWorkPortsNeedsString()
    {

        /* minimalcore:start */
        if (!this.patch.isEditorMode()) return;
        for (let i = 0; i < arguments.length; i++)
            if (this.linkTimeRules.needsStringToWork.indexOf(arguments[i]) == -1) this.linkTimeRules.needsStringToWork.push(arguments[i]);

        /* minimalcore:end */
    }

    /**
     * show a small X to indicate op is not working when given ports are not linked
     * @param {Array<Port>} port
     */
    toWorkPortsNeedToBeLinked()
    {

        /* minimalcore:start */
        if (!this.patch.isEditorMode()) return;
        for (let i = 0; i < arguments.length; i++)
            if (this.linkTimeRules.needsLinkedToWork.indexOf(arguments[i]) == -1) this.linkTimeRules.needsLinkedToWork.push(arguments[i]);

        /* minimalcore:end */
    }

    toWorkPortsNeedToBeLinkedReset()
    {

        /* minimalcore:start */
        if (!this.patch.isEditorMode()) return;
        this.linkTimeRules.needsLinkedToWork.length = 0;
        if (this.checkLinkTimeWarnings) this.checkLinkTimeWarnings();

        /* minimalcore:end */
    }

    initVarPorts()
    {
        for (let i = 0; i < this.portsIn.length; i++)
        {
            const varName = this.portsIn[i].getVariableName();
            if (varName && this.portsIn[i]._variableIn?.getName() !== varName) this.portsIn[i].setVariable(varName);
        }
    }

    checkLinkTimeWarnings() {}
    _checkLinksNeededToWork() { }

    /**
     * refresh op parameters, if current op is selected
     */
    refreshParams()
    {

        /* minimalcore:start */
        if (this.patch && this.patch.isEditorMode() && this.isCurrentUiOp()) Patch.getGui().opParams.show(this);

        /* minimalcore:end */
    }

    /**
     * Returns true if op is selected and parameter are shown in the editor, can only return true if in editor/ui
     * @returns {Boolean} - is current ui op
     */
    isCurrentUiOp()
    {

        /* minimalcore:start */
        if (this.patch.isEditorMode()) return Patch.getGui().patchView.isCurrentOp(this);

        /* minimalcore:end */
    }

    /**
     *
     * @param {Number} api graphics api, 1 = webgl, 2 = webgpu
     */
    checkGraphicsApi(api = 1)
    {

        /* minimalcore:start */
        if (this.patch.isEditorMode())
            if (this.patch.cg && this.patch.cg.gApi != api)
                this.setUiError("wronggapi", "Wrong graphics API", 2);

        /* minimalcore:end */

    }

    /**
     * @param {Op} op
     * @param {string} name
     * @param {number} type
     * @param {PortUiAttribs} [uiAttribs]
     */
    newPort(op, name, type, uiAttribs)
    {
        return new CABLES.Port(op, name, type, uiAttribs);
    }

}
