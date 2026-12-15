class DracoDecoderClass
{
    constructor()
    {
        this.workerLimit = 4;
        this.workerPool = [];
        this.workerNextTaskID = 1;
        this.workerSourceURL = "";

        this.config = {
            "wasm": Uint8Array.from(atob(staticAttachments.draco_decoder_wasm), (c) => { return c.charCodeAt(0); }),
            "wrapper": atob(staticAttachments.draco_wasm_wrapper_js),
            "decoderSettings": {},
        };

        const dracoWorker = this._DracoWorker.toString();
        const workerCode = dracoWorker.substring(dracoWorker.indexOf("{") + 1, dracoWorker.lastIndexOf("}"));

        const jsContent = this.config.wrapper;
        const body = [
            "/* draco decoder */",
            jsContent,
            "",
            "/* worker */",
            workerCode
        ].join("\n");

        this.workerSourceURL = URL.createObjectURL(new Blob([body]));
    }

    _getWorker(taskID, taskCost)
    {
        if (this.workerPool.length < this.workerLimit)
        {
            const worker = new Worker(this.workerSourceURL);
            worker._callbacks = {};
            worker._taskCosts = {};
            worker._taskLoad = 0;
            worker.postMessage({ "type": "init", "decoderConfig": this.config });
            worker.onmessage = (e) =>
            {
                const message = e.data;

                switch (message.type)
                {
                    case "done":
                        worker._callbacks[message.taskID].finishedCallback(message.geometry);
                        break;

                    case "error":
                        worker._callbacks[message.taskID].errorCallback(message);
                        break;

                    default:
                        op.error("THREE.DRACOLoader: Unexpected message, \"" + message.type + "\"");
                }
                this._releaseTask(worker, message.taskID);
            };
            this.workerPool.push(worker);
        }
        else
        {
            this.workerPool.sort(function (a, b)
            {
                return a._taskLoad > b._taskLoad ? -1 : 1;
            });
        }

        const worker = this.workerPool[this.workerPool.length - 1];
        worker._taskCosts[taskID] = taskCost;
        worker._taskLoad += taskCost;
        return worker;
    }

    decodeGeometry(buffer, finishedCallback, errorCallback = null)
    {
        const taskID = this.workerNextTaskID++;
        const taskCost = buffer.byteLength;

        const worker = this._getWorker(taskID, taskCost);
        worker._callbacks[taskID] = { finishedCallback, errorCallback };
        worker.postMessage({ "type": "decode", "taskID": taskID, buffer }, [buffer]);
    }

    _releaseTask(worker, taskID)
    {
        worker._taskLoad -= worker._taskCosts[taskID];
        delete worker._callbacks[taskID];
        delete worker._taskCosts[taskID];
    }

    _DracoWorker()
    {
        let pendingDecoder;

        onmessage = function (e)
        {
            const message = e.data;
            switch (message.type)
            {
                case "init":
                    const decoderConfig = message.decoderConfig;
                    const moduleConfig = decoderConfig.decoderSettings;
                    pendingDecoder = new Promise(function (resolve)
                    {
                        moduleConfig.onModuleLoaded = function (draco)
                        {
                            // Module is Promise-like. Wrap before resolving to avoid loop.
                            resolve({ "draco": draco });
                        };
                        moduleConfig.wasmBinary = decoderConfig.wasm;
                        DracoDecoderModule(moduleConfig); // eslint-disable-line no-undef
                    });
                    break;
                case "decode":
                    pendingDecoder.then((module) =>
                    {
                        const draco = module.draco;

                        const f = new draco.Decoder();
                        const dataBuff = new Int8Array(message.buffer);

                        const geometryType = f.GetEncodedGeometryType(dataBuff);
                        const buffer = new draco.DecoderBuffer();
                        buffer.Init(dataBuff, dataBuff.byteLength);

                        let outputGeometry = new draco.Mesh();
                        const status = f.DecodeBufferToMesh(buffer, outputGeometry);
                        const attribute = f.GetAttributeByUniqueId(outputGeometry, 1);
                        const geometry = dracoAttributes(draco, f, outputGeometry, geometryType, name);

                        this.postMessage({ "type": "done", "taskID": message.taskID, "geometry": geometry });

                        draco.destroy(f);
                        draco.destroy(buffer);
                    });
                    break;
            }
        };

        let dracoAttributes = function (draco, decoder, dracoGeometry, geometryType, name)
        {
            const attributeIDs = {
                "position": draco.POSITION,
                "normal": draco.NORMAL,
                "color": draco.COLOR,
                "uv": draco.TEX_COORD,
                "joints": draco.GENERIC,
                "weights": draco.GENERIC,
            };
            const attributeTypes = {
                "position": "Float32Array",
                "normal": "Float32Array",
                "color": "Float32Array",
                "weights": "Float32Array",
                "joints": "Uint8Array",
                "uv": "Float32Array"
            };

            const geometry = {
                "index": null,
                "attributes": []
            };

            let count = 0;
            for (const attributeName in attributeIDs)
            {
                let attributeID = decoder.GetAttributeId(dracoGeometry, attributeIDs[attributeName]);

                count++;
                if (attributeID != -1)
                {
                    const attributeType = attributeTypes[attributeName];
                    let attribute = decoder.GetAttribute(dracoGeometry, attributeID);
                    geometry.attributes.push(decodeAttribute(draco, decoder, dracoGeometry, attributeName, attributeType, attribute));
                }
            }
            let uvCount = 0,
                uv1Att = null;
            for (let i = 0; i < dracoGeometry.num_attributes(); i++)
            {
                const att = decoder.GetAttribute(dracoGeometry, i);
                if (att.attribute_type() === draco.TEX_COORD)
                {
                    if (uvCount > 0)
                    {
                        const attributeType = attributeTypes.uv;
                        geometry.attributes.push(decodeAttribute(draco, decoder, dracoGeometry, "uv" + uvCount, attributeType, att));
                        break;
                    }
                    uvCount++;
                }
            }

            if (geometryType === draco.TRIANGULAR_MESH) geometry.index = decodeIndex(draco, decoder, dracoGeometry);
            else op.warn("unknown draco geometryType", geometryType);

            draco.destroy(dracoGeometry);
            return geometry;
        };

        let decodeIndex = function (draco, decoder, dracoGeometry)
        {
            const numFaces = dracoGeometry.num_faces();
            const numIndices = numFaces * 3;
            const byteLength = numIndices * 4;
            const ptr = draco._malloc(byteLength);

            decoder.GetTrianglesUInt32Array(dracoGeometry, byteLength, ptr);
            const index = new Uint32Array(draco.HEAPF32.buffer, ptr, numIndices).slice();

            draco._free(ptr);

            return {
                "array": index,
                "itemSize": 1
            };
        };

        let decodeAttribute = function (draco, decoder, dracoGeometry, attributeName, attributeType, attribute)
        {
            let bytesPerElement = 4;
            if (attributeType === "Float32Array") bytesPerElement = 4;
            else if (attributeType === "Uint8Array") bytesPerElement = 1;
            else op.warn("unknown attrtype bytesPerElement", attributeType);

            const numComponents = attribute.num_components();
            const numPoints = dracoGeometry.num_points();
            const numValues = numPoints * numComponents;
            const byteLength = numValues * bytesPerElement;
            const dataType = getDracoDataType(draco, attributeType);
            const ptr = draco._malloc(byteLength);
            let array = null;

            decoder.GetAttributeDataArrayForAllPoints(dracoGeometry, attribute, dataType, byteLength, ptr);

            if (attributeType === "Float32Array") array = new Float32Array(draco.HEAPF32.buffer, ptr, numValues).slice();
            else if (attributeType === "Uint8Array") array = new Uint8Array(draco.HEAPF32.buffer, ptr, numValues).slice();
            else op.warn("unknown attrtype", attributeType);

            draco._free(ptr);

            return {
                "name": attributeName,
                "array": array,
                "itemSize": numComponents
            };
        };

        let getDracoDataType = function (draco, attributeType)
        {
            switch (attributeType)
            {
                case "Float32Array":
                    return draco.DT_FLOAT32;
                case "Int8Array":
                    return draco.DT_INT8;
                case "Int16Array":
                    return draco.DT_INT16;
                case "Int32Array":
                    return draco.DT_INT32;
                case "Uint8Array":
                    return draco.DT_UINT8;
                case "Uint16Array":
                    return draco.DT_UINT16;
                case "Uint32Array":
                    return draco.DT_UINT32;
            }
        };
    }
}

window.DracoDecoder = new DracoDecoderClass();
