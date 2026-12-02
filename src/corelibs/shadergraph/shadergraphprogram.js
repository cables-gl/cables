import { Events } from "cables-shared-client";
import { Op, Port } from "cables";
import { Lang } from "./lang.js";

/**
 * @typedef ShaderNodeParam
 * @property {string} type
 * @property {number} value
 * @property {string} type
 * @property {string} name
 * @property {boolean} gen
 * @property {Port} port
 * @property {boolean} resultType - change to result type when that changes
 * @property {Object} [data]
 */

/**
 * @typedef ShaderNode
 * @property {"function"|"constructor"|"value"|"existingvar"|"operator"|"var"|"component"|"string"|"override"|"bindstruct"|"swizzle"|"setvar"|"inline"} [type]
 * @property {string} [name]
 * @property {function} [update]
 * @property {string} [title]
 * @property {string} resultVarName
 * @property {string} id
 * @property {boolean} maxGen
 * @property {number} value
 * @property {number[]} values
 * @property {ShaderNodeParam[]} params
 * @property {ShaderNodeParam[]} results
 * @property {string} src - this source code will only appended once (per op name) into the shader header
 * @property {string} srcUni - this source code will appended once per op instance id
 * @property {string} [srcHead] - like src, but always placed at the top of the header
 * @property {string} srcSwizzle
 * @property {string} [srcInline]
 * @property {string} [srcInlineEnd]
 * @property {import("./shadergraphop.js").ShaderGraphOp} [op]
 * @property {function} [updateGraph]
 * @property {function} [setResultType]
 */

/**
 * @typedef CompileOptions
 * @property {string} name
 * @property {string} reason
 * @property {boolean} showId
 * @property {boolean} showType
 * @property {boolean} debug
 */
let shaderIdCounter = 0;

export class ShaderGraphProgram extends Events
{

    /** @type {Lang} */
    lang;

    /** @type {Port} */
    #port;

    options = {};

    /** @type {Object<String,any>} */
    _opIdsHeadFuncSrc = {};

    /** @type {Object<String,any>} */
    _opIdsHeadUniSrc = {};

    /** @type {Object<String,any>} */
    _opIdsFuncCallSrc = {};

    /** @type {Object<String,any>} */
    _functionIdInHead = {};

    /** @type {Object<String,any>} */
    _opIdsHeadSrc = {};

    _headSrc = "";
    _headFuncSrc = "";
    _headUniSrc = "";

    /** @type {string[]} */
    _codeLinesMain = [];

    /** @type {string[]} */
    _codeLinesHead = [];

    _codeLines = this._codeLinesMain;

    finalSrc = "";
    updateableOps = {};

    /**
     * @param {Port} port
     * @param {Lang} lang
     */
    constructor(port, lang)
    {
        super();
        this.#port = port;
        this.lang = lang;
    }

    /**
     * @param {Op<any>} op
     */
    addOpShaderFuncCode(op)
    {

        /** @type {ShaderNode} */
        const node = op.tempData.shaderNode;

        // this._headFuncSrc += "// addfunc " + node.name + "::" + node.srcUni + "\n";

        if (!node) return;
        if (node.srcUni && this._opIdsHeadUniSrc[op.id] != node.srcUni)
        {
            this._headFuncSrc += (node.srcUni || "") + "\n";
            this._opIdsHeadUniSrc[op.id] = node.srcUni;
        }

        if (node.hasOwnProperty("src") && this._opIdsHeadFuncSrc[op.name] != String(node.src))
        {
            node.src = String(node.src);
            this._headFuncSrc = (node.src || "") + "\n" + this._headFuncSrc;
            this._opIdsHeadFuncSrc[op.name] = String(node.src);
        }

        if (node.srcHead && this._opIdsHeadSrc[op.name] != node.srcHead)
        {
            this._headSrc += node.srcHead + "\n";
            this._opIdsHeadSrc[op.name] = node.srcHead;
        }

    }

    /**
     * @param {Port} otherPort
     * @param {ShaderNode} node
     * @param {ShaderNodeParam} param
     */
    _getPortParamStr(otherPort, node, param)
    {
        let paramStr = "";

        /** @type {ShaderNode} */
        const otherNode = otherPort.op.tempData.shaderNode;

        this.execNode(otherPort.op);

        if (!otherNode) return;
        if (otherNode.type == "bindstruct")
        {
            paramStr += otherPort.op.tempData.shaderNode.name + "." + otherPort.name;
        }
        else if (otherNode.type == "component")
        {
            const otp = otherNode.params[0].port;

            if (otp && otp.links.length)
            {
                const sourcePort = otp.links[0].getOtherPort(otp);

                this.execNode(sourcePort.op);

                this.log(node, "component", otp.name, param.port.name);

                paramStr += this.lang.convertTypes(
                    this.log.bind(this),
                    param.type,
                    "float",
                    sourcePort.op.tempData.shaderNode.resultVarName + "." + otherPort.name,
                    otherNode);

            }
            else console.log("no otp");
        }
        else
        if (otherNode.results[0])
        {
            // if (doConvert)
            // this.log(node, "param conv ?", otherNode.resultVarName, param.type, "to", otherNode.result.type, node.results[0].type);
            paramStr += this.lang.convertTypes(
                this.log.bind(this),
                param.type,
                otherNode.results[0].type,
                otherNode.resultVarName,
                otherNode);

            if (this.options.debug)
                paramStr += "/* conv " + "param [" + param.type + ": " + param.port.name + "]" + otherNode.results[0].type + " " + otherPort.name + " */";
        }

        if (otherPort.direction == Port.DIR_OUT)
            this.execNode(otherPort.op);

        return paramStr;
    }

    /**
     * @param {Op} op
     */
    execNode(op)
    {

        /* minimalcore:start */
        this.detectLangProblems(this.lang.name, op);

        /* minimalcore:end */

        /** @type {ShaderNode} */
        const node = op.tempData.shaderNode;

        if (!node) return;
        if (node.srcInline) this._codeLines.push(node.srcInline);

        this.addOpShaderFuncCode(op);
        this.log(node, "execnode start " + op.name);
        let callstr = "    ";
        if (!node) return console.log("no node?");

        if (node.update) this.updateableOps[node.id] = node;
        if (node.type == "component") return;
        if (node.type == "bindstruct") return;
        if (node.type == "var")node.resultVarName = node.name;
        if (node.type == "setvar")node.resultVarName = node.name;
        if (!node.resultVarName) node.resultVarName = ("r" + op.getTitle() + "_" + node.id);

        if (node.maxGen) node.setResultType(ShaderGraphProgram.getMaxGenTypeFromInputParams(node.params, op.portsOut[0]));

        let title = "";
        if (node.title == "name") title += node.name + " ";
        if (this.options.showType && node.results.length == 1) title += node.results[0].type + " ";
        if (this.options.showId) title += " " + node.resultVarName;

        /* minimalcore:start */
        op.setUiAttrib({ "extendTitle": title || "" });

        /* minimalcore:end */

        const varDef = this.lang.getVarDef(node);

        if (node.resultVarName) callstr += this.lang.getResultDef(node);

        else if (varDef)callstr += varDef;
        else callstr += ("/* no var?? */");

        if (this._opIdsFuncCallSrc[node.id]) return;
        this._opIdsFuncCallSrc[node.id] = true;

        /// //////

        if (node.type == "value" && node.values) callstr += this.lang.vecStr(node.values);

        if (node.type == "function") callstr += node.name + "(";
        if (node.type == "string") callstr += node.name;

        const numObjectPorts = this.countObjectInputPorts(op);
        let count = 0;

        if (node.params && node.type != "value")
        {
            for (let i = 0; i < node.params.length; i++)
            {
                let paramStr = "";

                const param = node.params[i];
                const port = param.port;

                if (port.type != Port.TYPE_OBJECT) continue;

                // parameters...
                if (port.isLinked())
                {
                    // let doConvertTypes = true;

                    if (node.type == "constructor")
                    {
                        // doConvertTypes = false;
                        if (i == 0) paramStr += node.name + "(";
                        if (port.links.length > 1) this.log(node, "WARNING: param should only have one connection" + port.name);
                    }

                    for (let j = 0; j < port.links.length; j++)
                    {
                        const otherPort = port.links[j].getOtherPort(port);

                        paramStr += this._getPortParamStr(otherPort, node, param);

                        this.addOpShaderFuncCode(otherPort.op);
                    }

                    if (node.type == "constructor")
                        if (i == op.portsIn.length - 1)paramStr += ")";
                }
                else
                {
                    this.addOpShaderFuncCode(port.op);

                    let defaul = null;
                    if (port.attribs.sg) defaul = port.attribs.sg;
                    defaul = defaul || port.op.tempData.shaderNode.params[i].default;

                    paramStr = this.lang.getDefaultParameter(port.op.tempData.shaderNode.params[i].type, defaul);
                }

                if (node.type != "inline" && node.type != "existingvar")
                {
                    if (paramStr) callstr += paramStr;
                    else if (node.type == "function" && count < numObjectPorts - 1) callstr += " " + node.name + " ";

                    if (count < numObjectPorts - 1)
                    {
                        if (node.type == "operator") callstr += node.name; // math symbol +-/ , NOT var name
                        else callstr += ", ";
                    }
                }
                if (node.type == "swizzle")
                {
                    callstr += node.srcSwizzle;
                }
                count++;
            }
        }

        if (node.type == "function") callstr += ")";
        if (callstr.trim() != "") callstr += ";";

        /* minimalcore:start */
        if (op.uiAttribs.comment)callstr += this.comment(op.uiAttribs.comment);
        this.log(node, "execnode  [" + node.type + "]");

        /* minimalcore:end */

        if (callstr.trim() != "") callstr += "\n";
        this._codeLines.push(callstr);

        if (node.srcInlineEnd) this._codeLines.push(node.srcInlineEnd);

        // if (node.type == "existingvar") return "";
        // else
        return node.resultVarName;
    }

    /**
     * @param {Op<any>} op
     */
    countObjectInputPorts(op)
    {
        let count = 0;
        for (let i = 0; i < op.portsIn.length; i++)
            if (op.portsIn[i].type == Port.TYPE_OBJECT) count++;
        return count;
    }

    /**
     * @param {string} str
     */
    comment(str, newline = false)
    {
        str = " /* " + str + "  */ ";
        if (newline)str += "\n";
        return str;
    }

    log(node, ...args)
    {
        if (!this.options.debug) return;
        const str = "    // " + node.name + ":" + args.map(String).join(" ");
        this._codeLines.push(str);
    }

    /**
     * @param {CompileOptions} options
     */
    compile(options)
    {
        if (this._compiling) return; // type changes while compiling trigger change events that call compile again
        this._compiling = true;

        const port = this.#port;

        this.updateableOps = {};
        this.options = options || {};
        this._codeLines = [];
        this._functionIdInHead = {};
        this._opIdsFuncCallSrc = {};
        this._opIdsHeadFuncSrc = {};
        this._opIdsHeadUniSrc = {};
        this._opIdsHeadSrc = {};
        this._headSrc = "";
        this._headFuncSrc = "";
        this._headUniSrc = "";

        if (!port.ports)
        {
            // delete this after upgrading "short"
            const l = port.links;
            for (let i = 0; i < l.length; i++)
            {
                const lnk = l[i];
                this.execNode(lnk.getOtherPort(port).op);
            }
        }
        else
        {
            for (let i = 0; i < port.ports.length; i++)
            {
                if (port.ports[i].isLinked())
                {
                    const lnk = port.ports[i].links[0];
                    this.execNode(lnk.getOtherPort(port.ports[i]).op);
                }
            }
        }
        port.emitEvent("heavyEvent", { "name": "program" });
        this.srcMain = this._codeLines.join("\n");
        this.srcHeader = this._headSrc + this._headFuncSrc;
        this._compiling = false;

        this.emitEvent("compiled");
    }

    static getNewId()
    {
        return String(++shaderIdCounter);
    }

    /**
     * @param {Port} port
     */
    static getParamFromPort(port)
    {

        /** @type {ShaderNode} */
        const node = port.op.tempData.shaderNode;
        if (node.params)
            for (let i = 0; i < node.params.length; i++)
                if (node.params[i].port == port) return node.params[i];

        if (node.results)
            for (let i = 0; i < node.results.length; i++)
                if (node.results[i].port == port) return node.results[i];

        console.warn("could not find param for port ", port);

        return node;
    }

    /**
     * @param {import("./shadergraphprogram").ShaderNodeParam[]} params
     * @param {Port} [portsSetType]
     */
    static getMaxGenTypeFromInputParams(params, portsSetType)
    {
        params = params || [];
        const types = ["float", "vec2", "vec3", "vec4"];
        let typeIdx = 0;

        for (let j = 0; j < params.length; j++)
        {
            if (!params[j].port) continue;
            for (let i = 0; i < params[j].port.links.length; i++)
            {
                const otherport = params[j].port.links[i].getOtherPort(params[j].port);
                const otherop = otherport.op;
                const r = otherop.tempData.shaderNode.op.getResult(otherport.name);

                if (r)
                {
                    const t = types.indexOf(r.type);
                    typeIdx = Math.max(typeIdx, t);
                }
            }

        }

        const t = types[typeIdx];

        if (portsSetType) portsSetType.op.tempData.shaderNode.setResultType(t);

        return t;
    }

    /* minimalcore:start */
    /**
     * @param {string} lang
     * @param {Op} op
     */
    detectLangProblems(lang, op)
    {
        if (lang == "glsl" && op.objName.toLowerCase().includes("wgsl") || lang == "wgsl" && op.objName.toLowerCase().includes("glsl"))
            op.setUiError("sglang", "language conflict: seems not to be " + lang);
    }

    /* minimalcore:end */

    // /**
    //  * @param {boolean} main
    //  */
    // setCodeScopeMain(main)
    // {
    //     if (main) this._codeLines = this._codeLinesMain;
    //     else this._codeLines = this._codeLinesHead;
    // }
}
