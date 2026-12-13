let tab = null;
let maxChilds = 100;
let nodeFilter = "";
let nodeFilterTo = null;

function closeTab()
{
    if (tab) gui.mainTabs.closeTab(tab.id);
    tab = null;
}

/**
 * @param {string} str
 */
function escHtml(str)
{
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * @param {String} str
 */
function escArg(str)
{
    return escHtml(String(str).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
}

/**
 * @param {string | any[]} arr
 */
function formatVec(arr)
{
    const nums = [];
    for (let i = 0; i < arr.length; i++)
    {
        nums.push(Math.round(arr[i] * 1000) / 1000);
    }

    return nums.join(",");
}

op.refreshInfo = () =>
{
    closeTab();
    printInfo();
};

op.toggleShowAll = () =>
{
    if (maxChilds == 100) maxChilds = 9999999;
    else maxChilds = 100;
    closeTab();
    printInfo();
};

/**
 * @param {string} html
 * @param {Object} node
 * @param {number} level
 */
function printNode(html, node, level)
{
    if (!gltf) return;

    if (nodeFilter && !node.name.toLowerCase().includes(nodeFilter))
    {
        for (let i = 0; i < Math.min(maxChilds, node.children.length); i++)
            html = printNode(html, gltf.nodes[node.children[i]], level + 1);

        return html;
    }

    html += "<tr class=\"row\">";

    let ident = "";
    let identSpace = "";

    let hideclass = "";
    if (node.hidden) hideclass = "node-hidden";
    html += "<td><span class=\"icon iconhover icon-eye " + hideclass + "\" onclick=\"gui.corePatch().getOpById('" + op.id + "').toggleNodeVisibility('" + escArg(node.name) + "');this.classList.toggle('node-hidden');\"></span></td>";

    for (let i = 1; i < level; i++)
    {
        identSpace += "&nbsp;&nbsp;&nbsp;";
        let identClass = "identBg";
        if (i == 1) identClass = "identBgLevel0";
        ident += "<td class=\"ident " + identClass + "\" ><div style=\"\"></div></td>";
    }
    let id = CABLES.uuid();
    html += ident;
    html += "<td colspan=\"" + (21 - level) + "\">";

    if (node.mesh && node.mesh.meshes.length) html += "<span class=\"icon icon-cube\"></span>&nbsp;";
    else html += "<span class=\"icon icon-box-select\"></span> &nbsp;";

    html += escHtml(node.name);
    if (node.children && node.children.length) html += "<span style=\"opacity:0.5\"> (" + node.children.length + ")</span>";

    html += "</td><td></td>";

    /// // transformation info
    html += "<td>";

    if (node._node.translation || node._node.rotation || node._node.scale)
    {
        let info = "";

        if (node._node.translation) info += "Translate: " + formatVec(node._node.translation) + "<br/>";
        if (node._node.rotation) info += "Rotation: " + formatVec(node._node.rotation) + "<br/>";
        if (node._node.scale) info += "Scale: " + formatVec(node._node.scale) + "<br/>";

        html += "<span class=\"icon icon-gizmo tt\" data-tt=\"" + info + "\"></span> &nbsp;";
    }

    if (node.extensions && node.extensions.EXT_mesh_gpu_instancing)
    {
        let info = "instanced<br/>";
        // console.log(node.extensions);

        let count = gltf.json.accessors[node.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION].count;
        info += "instances:" + count;

        html += "<span class=\"tt\" data-tt=\"" + info + "\">" + count + "x</span> &nbsp;";
    }

    if (node.warning) html += node.warning;

    if (node._animRot || node._animScale || node._animTrans)
    {
        let info = "Animated: ";
        if (node._animRot) info += "Rot ";
        if (node._animScale) info += "Scale ";
        if (node._animTrans) info += "Trans ";

        html += "<span class=\"icon icon-clock tt\" data-tt=\"" + info + "\"></span>&nbsp;";
    }

    // if (!node._node.translation && !node._node.rotation && !node._node.scale && !node._animRot && !node._animScale && !node._animTrans) html += "-";

    html += "</td>";
    /// ///////has
    if (node.mesh)
    {

        // materials
        html += "<td>";
        let matStr = "";
        let countMats = 0;
        for (let i = 0; i < node.mesh.meshes.length; i++)
        {
            if (countMats > 0) matStr += ", ";
            if (gltf.json.materials && node.mesh.meshes[i].hasOwnProperty("material"))
            {
                if (gltf.json.materials[node.mesh.meshes[i].material])
                {
                    matStr += escHtml(gltf.json.materials[node.mesh.meshes[i].material].name || "");
                    countMats++;
                }
            }
        }
        if (countMats > 1) html += "<span class=\"tt\" data-tt=\"" + matStr + "\">" + countMats + " materials</span>";
        else if (countMats == 0) html += "none";
        else html += matStr;

        html += "</td>";

        // mesh names
        let namestt = "";
        for (let i = 0; i < node.mesh.meshes.length; i++)
        {
            if (i > 0) namestt += ", ";
            namestt += escHtml(node.mesh.meshes[i].name || "");
        }

        html += "<td style=\"text-overflow:ellipsis;max-width:100px;overflow:hidden;\" class=\"tt\" data-tt=\"" + namestt + "\">";
        for (let i = 0; i < node.mesh.meshes.length; i++)
        {
            if (i > 0) html += ", ";
            html += escHtml(node.mesh.meshes[i].name || "");
        }

        html += "</td>";

        // skin
        html += "<td>";
        html += node.hasSkin() || "-";
        html += "</td>";
    }
    else
    {
        html += "<td></td><td></td><td></td>";
    }

    html += "<td>";
    if (node.isChild)
        html += "<span class=\"button-small\" onclick=\"gui.corePatch().getOpById('" + op.id + "').setOrder('" + escArg(node.name) + "');\">" + node.order + "</span>";
    html += "</td>";

    html += "<td>";

    html += "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeNode('" + escArg(node.name) + "','transform')\" class=\"iconbutton-small tt\" data-tt=\"Trans\"><span class=\"icon icon-gizmo\"></span></a>";
    html += " <a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeNode('" + escArg(node.name) + "','hierarchy')\" class=\"iconbutton-small tt\" data-tt=\"Hierarchy\"><span class=\"icon icon-list\"></span></a>";
    html += " <a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeNode('" + escArg(node.name) + "')\" class=\"iconbutton-small tt\" data-tt=\"Node\"><span class=\"icon icon-op\"></span></a>";

    if (node.hasSkin())
        html += " <a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeNode('" + escArg(node.name) + "',false,{skin:true});\" class=\"treebutton\">Skin</a>";

    html += "</td>";

    html += "</tr>";

    for (let i = 0; i < Math.min(maxChilds, node.children.length); i++)
        html = printNode(html, gltf.nodes[node.children[i]], level + 1);

    if (node.children.length > maxChilds)
        html += "<tr ><td></td><td colspan=\"14\"><br/><br/><a onclick=\"gui.corePatch().getOpById('" + op.id + "').toggleShowAll()\" class=\"button-small\">...and many more</a><br/><br/><br/></td></tr>";

    return html;
}

function getMaterialTexWarnings(mat, idx)
{
    // an assigned shader replaces the material properties completely
    if (gltf.shaders[idx]) return [];

    const pbr = mat.pbrMetallicRoughness || {};
    const lightmap = mat.extensions && mat.extensions.CABLES_materials_lightmap;
    const texs = [
        ["NORM", "normalTexture", mat.normalTexture],
        ["BASE", "diffuseTexture", pbr.baseColorTexture],
        ["MR", "metalRoughnessTexture", pbr.metallicRoughnessTexture],
        ["OCC", "occlusionTexture", mat.occlusionTexture],
        ["EMISS", "emissionTexture", mat.emissiveTexture],
        ["LIGHT", "lightmapTexture", lightmap && lightmap.lightMapTexture]
    ].filter((t) => { return t[2]; });

    if (!texs.length) return [];
    if (!inUseMatProps.get()) return ["textures not used: Use Material Properties is off"];
    if (!inUseMatTexProps.get()) return ["textures not used: Use Material Textures is off"];

    const shader = gltf.materials[idx] && gltf.materials[idx].boundShader;
    if (!shader) return ["textures not checked: material was not rendered yet"];

    const warnings = [];
    const unis = shader.materialPropUniforms;
    for (const [label, uniName] of texs)
    {
        const uni = unis[uniName];
        // bind() only sets the emission texture on shaders that also have emissiveColor (PbrMaterial_v3)
        const usable = uni && uni.isValidLoc() && (uniName != "emissionTexture" || unis.emissiveColor);
        if (!usable) warnings.push(label + " texture not used: shader has no active " + uniName + " uniform");
    }
    return warnings;
}

function printMaterial(mat, idx)
{
    if (nodeFilter && !mat.name.toLowerCase().includes(nodeFilter)) return "";

    let html = "<tr>";
    html += " <td>" + idx + "</td>";
    html += " <td>" + escHtml(mat.name) + "</td>";
    html += " <td>";

    const info = JSON.stringify(mat, null, 4).replaceAll("\"", "").replaceAll("\n", "<br/>");

    html += "<span class=\"icon icon-info\" onclick=\"new CABLES.UI.ModalDialog({ 'html': '<pre>" + info + "</pre>', 'title': '" + escArg(mat.name) + "' });\"></span>&nbsp;";

    if (mat.doubleSided) html += "<span class=\"tt\" data-tt=\"Double Sided\">DS </span>&nbsp;";

    html += "</td>";
    html += "<td>";

    if (mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorFactor)
    {
        let rgb = "";
        rgb += "" + Math.round(mat.pbrMetallicRoughness.baseColorFactor[0] * 255);
        rgb += "," + Math.round(mat.pbrMetallicRoughness.baseColorFactor[1] * 255);
        rgb += "," + Math.round(mat.pbrMetallicRoughness.baseColorFactor[2] * 255);

        html += "<div style=\"width:30px;height:15px;background-color:rgb(" + rgb + ");display:inline-block\">&nbsp;</a></div>";
    }

    html += "</td>";

    html += "<td style=\"\">" + (gltf.shaders[idx] ? "-" : "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').assignMaterial('" + escArg(mat.name) + "')\" class=\"treebutton\">Assign</a>&nbsp;");
    // html += (gltf.shaders[idx] ? "-" : "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeMaterial('" + escArg(mat.name) + "')\" class=\"treebutton\">Properties</a>&nbsp;");

    let texStr = "";
    if (gltf.json.textures)
    {
        if (mat.normalTexture) texStr += "NORM " + getTextureSourceForIndex(gltf, mat.normalTexture.index) + ", ";
        if (mat.emissiveTexture) texStr += "EMISS " + getTextureSourceForIndex(gltf, mat.emissiveTexture.index) + ", ";
        if (mat.extensions && mat.extensions.CABLES_materials_lightmap && mat.extensions.CABLES_materials_lightmap.lightMapTexture) texStr += "LIGHT " + getTextureSourceForIndex(gltf, mat.extensions.CABLES_materials_lightmap.lightMapTexture.index) + ", ";
        if (mat.occlusionTexture) texStr += "OCC " + getTextureSourceForIndex(gltf, mat.occlusionTexture.index) + ", ";
        if (mat.pbrMetallicRoughness)
        {
            if (mat.pbrMetallicRoughness.baseColorTexture) texStr += "BASE " + getTextureSourceForIndex(gltf, mat.pbrMetallicRoughness.baseColorTexture.index) + ", ";
            if (mat.pbrMetallicRoughness.metallicRoughnessTexture) texStr += "MR " + getTextureSourceForIndex(gltf, mat.pbrMetallicRoughness.metallicRoughnessTexture.index) + ", ";
        }

        if (texStr) html += "Textures: " + texStr;
    }

    const warnings = getMaterialTexWarnings(mat, idx);
    if (warnings.length) html += "<br/><span style=\"color:var(--color-warning)\"><span class=\"icon icon-alert-triangle\"></span> " + warnings.join("<br/>") + "</span>";
    html += "</td>";

    html += "</tr>";
    return html;
}

function printInfo()
{
    const guiId = CABLES.simpleId();
    if (!gltf)
        if (tab) return tab.html("//");
        else return;

    const startTime = performance.now();
    const sizes = {};
    let html = "<div style=\"overflow:scroll;width:100%;height:100%\">";
    html += "<input id=\"gltfsearchnodes\" value=\"" + nodeFilter + "\" type=\"search\" style=\"width: 150px;top:40px;margin-right:20px;position:absolute;right:0px;\" placeholder=\"Filter\">";

    html += "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').refreshInfo()\" class=\"button-small\">Refresh</a><br/><br/>";
    html += "File: <a href=\"" + CABLES.platform.getCablesUrl() + "/asset/patches/?filename=" + inFile.get() + "\" target=\"_blank\">" + CABLES.basename(inFile.get()) + "</a><br/>";

    html += "Generator: " + gltf.json.asset.generator + "<br/>";
    html += "Extensions: " + (gltf.json.extensionsUsed || []).join(",") + "<br/>";

    let numNodes = 0;
    if (gltf.json.nodes) numNodes = gltf.json.nodes.length;
    html += "<div id=\"groupNodes" + guiId + "\">Nodes (" + numNodes + ")</div>";

    html += "<table id=\"sectionNodes\" class=\"table treetable\">";

    html += "<tr>";

    html += " <th></th>";
    html += " <th colspan=\"21\">Name</th>";
    html += " <th></th>";

    html += " <th>Material</th>";
    html += " <th>Mesh Geometry</th>";
    html += " <th>Skin</th>";
    html += " <th>Order</th>";
    html += " <th>Expose</th>";
    html += " <th></th>";
    html += "</tr>";

    for (let i = 0; i < gltf.nodes.length; i++)
    {
        if (!gltf.nodes[i].isChild)
            html = printNode(html, gltf.nodes[i], 1);
    }
    html += "</table>";

    // / ///////////////////////

    html += "<div id=\"groupMeshes" + guiId + "\">Mesh Geometries (" + gltf.json.meshes.length + ")</div>";

    html += "<table id=\"meshestable" + guiId + "\"  class=\"table treetable\">";
    html += "<tr>";
    html += " <th>Name</th>";
    html += " <th>Mode</th>";
    html += " <th>Node</th>";
    html += " <th>Material</th>";
    html += " <th>Vertices</th>";
    html += " <th>Attributes</th>";
    html += " <th>Expose</th>";
    html += "</tr>";

    let sizeBufferViews = [];
    sizes.meshes = 0;
    sizes.meshTargets = 0;

    for (let i = 0; i < gltf.json.meshes.length; i++)
    {
        if (nodeFilter && !gltf.json.meshes[i].name.toLowerCase().includes(nodeFilter)) continue;

        html += "<tr>";
        html += "<td>" + escHtml(gltf.json.meshes[i].name || "?") + "</td>";

        html += "<td>";
        if (gltf.json.meshes[i].primitives)
        {
            let mode = gltf.json.meshes[i].primitives[0].mode;
            if (mode === undefined) mode = 4;

            if (mode == 0)
            {
                html += "points";

                if (gltf.json.meshes[i].primitives[0].extensions &&
                    gltf.json.meshes[i].primitives[0].extensions.KHR_gaussian_splatting) html += " gauss splat";
            }
            else if (mode == 1) html += "lines";
            else if (mode == 2) html += "line_loop";
            else if (mode == 3) html += "line_strip";
            else if (mode == 4) html += "triangles";
            else if (mode == 5) html += "triangle_strip";
            else if (mode == 6) html += "triangle_fan";
            else html += "???";
        }
        else html += "unknown";
        html += "</td>";

        html += "<td>";

        let count = 0;
        let nodename = "";
        if (gltf.json.nodes)
            for (let j = 0; j < gltf.json.nodes.length; j++)
            {
                if (gltf.json.nodes[j].mesh == i)
                {
                    count++;
                    if (count == 1) nodename = gltf.json.nodes[j].name;
                }
            }
        if (count > 1) html += (count) + " nodes (" + escHtml(nodename) + " ...)";
        else html += escHtml(nodename || "");
        html += "</td>";

        // -------

        html += "<td>";
        for (let j = 0; j < gltf.json.meshes[i].primitives.length; j++)
        {
            if (gltf.json.meshes[i].primitives[j].hasOwnProperty("material"))
            {
                if (gltf.json.materials[gltf.json.meshes[i]])
                {
                    html += escHtml(gltf.json.materials[gltf.json.meshes[i].primitives[j].material].name || "-") + " ";
                }
            }
            else html += "None";
        }
        html += "</td>";

        html += "<td>";
        let numVerts = 0;
        for (let j = 0; j < gltf.json.meshes[i].primitives.length; j++)
        {
            if (gltf.json.meshes[i].primitives[j].attributes.POSITION != undefined)
            {
                let v = parseInt(gltf.json.accessors[gltf.json.meshes[i].primitives[j].attributes.POSITION].count);
                numVerts += v;
                html += "" + v + "<br/>";
            }
            else html += "-<br/>";
        }

        if (gltf.json.meshes[i].primitives.length > 1)
            html += "=" + numVerts;
        html += "</td>";

        html += "<td>";
        for (let j = 0; j < gltf.json.meshes[i].primitives.length; j++)
        {
            html += Object.keys(gltf.json.meshes[i].primitives[j].attributes);

            html += "<br/>";

            if (gltf.json.meshes[i].primitives[j].targets)
            {
                html += gltf.json.meshes[i].primitives[j].targets.length + " targets<br/>";

                if (gltf.json.meshes[i].extras && gltf.json.meshes[i].extras.targetNames)
                    html += "Targetnames:<br/>" + gltf.json.meshes[i].extras.targetNames.join("<br/>");

                html += "<br/>";
            }
        }

        html += "</td>";

        html += "<td>";
        for (let j = 0; j < gltf.json.meshes[i].primitives.length; j++)
        {
            html += " <a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeGeom('" + escArg(gltf.json.meshes[i].name) + "')\" class=\"iconbutton tt\" data-tt=\"create geometry op\"><span class=\"icon icon-cube\"></span></a>";
        }

        html += "</td>";
        html += "</tr>";

        for (let j = 0; j < gltf.json.meshes[i].primitives.length; j++)
        {
            const accessor = gltf.json.accessors[gltf.json.meshes[i].primitives[j].indices];
            if (accessor)
            {
                let bufView = accessor.bufferView;

                if (sizeBufferViews.indexOf(bufView) == -1)
                {
                    sizeBufferViews.push(bufView);
                    if (gltf.json.bufferViews[bufView]) sizes.meshes += gltf.json.bufferViews[bufView].byteLength;
                }
            }

            for (let k in gltf.json.meshes[i].primitives[j].attributes)
            {
                const attr = gltf.json.meshes[i].primitives[j].attributes[k];
                const bufView2 = gltf.json.accessors[attr].bufferView;

                if (sizeBufferViews.indexOf(bufView2) == -1)
                {
                    sizeBufferViews.push(bufView2);
                    if (gltf.json.bufferViews[bufView2]) sizes.meshes += gltf.json.bufferViews[bufView2].byteLength;
                }
            }

            if (gltf.json.meshes[i].primitives[j].targets)
                for (let k = 0; k < gltf.json.meshes[i].primitives[j].targets.length; k++)
                {
                    for (let l in gltf.json.meshes[i].primitives[j].targets[k])
                    {
                        const accessorIdx = gltf.json.meshes[i].primitives[j].targets[k][l];
                        const accessor = gltf.json.accessors[accessorIdx];
                        const bufView2 = accessor.bufferView;
                        if (sizeBufferViews.indexOf(bufView2) == -1)
                            if (gltf.json.bufferViews[bufView2])
                            {
                                sizeBufferViews.push(bufView2);
                                if (gltf.json.bufferViews[bufView2]) sizes.meshTargets += gltf.json.bufferViews[bufView2].byteLength;
                            }
                    }
                }
        }
    }
    html += "</table>";

    // / //////////////////

    let numMaterials = 0;
    if (gltf.json.materials) numMaterials = gltf.json.materials.length;
    html += "<div id=\"groupMaterials" + guiId + "\">Materials (" + numMaterials + ")</div>";

    if (!gltf.json.materials || gltf.json.materials.length == 0) {}
    else
    {
        html += "<table id=\"materialtable\"  class=\"table treetable\">";
        html += "<tr>";
        html += " <th>Index</th>";
        html += " <th>Name</th>";
        html += " <th>Properties</th>";
        html += " <th>Color</th>";
        html += " <th>Function</th>";
        html += " <th></th>";
        html += "</tr>";
        for (let i = 0; i < gltf.json.materials.length; i++)
        {
            html += printMaterial(gltf.json.materials[i], i);
        }
        html += "</table>";
    }

    // / ///////////////////

    let numImages = 0;
    if (gltf.json.images) numImages = gltf.json.images.length;
    html += "<div id=\"groupImages" + guiId + "\">Images (" + numImages + ")</div>";

    if (gltf.json.images)
    {
        html += "<div id=\"sectionImages" + guiId + "\">";

        html += "<table id=\"\" class=\"table treetable\">";

        html += "<tr>";
        html += "  <th>name</th>";
        html += "  <th>type</th>";
        html += "  <th>func</th>";
        html += "</tr>";

        sizes.images = 0;

        for (let i = 0; i < gltf.json.images.length; i++)
        {
            html += "<tr>";
            html += "<td>" + i + " " + escHtml(gltf.json.images[i].name) + "</td>";
            html += "<td>" + gltf.json.images[i].mimeType;

            if (gltf.json.images[i].hasOwnProperty("bufferView"))
            {
                if (!gltf.json.bufferViews[gltf.json.images[i].bufferView]) continue;
                sizes.images += gltf.json.bufferViews[gltf.json.images[i].bufferView].byteLength;
            }
            else html += " no bufferview?!";

            if (gltf.json.textures)
                for (let ti = 0; ti < gltf.json.textures.length; ti++)
                {
                    if (getTextureSourceForIndex(gltf, ti) != i) continue;
                    const tidx = i;

                    if (gltf.textures[tidx])
                    {
                        html += " - " + tidx + ": " + gltf.textures[tidx].getInfoLine();
                        if (gltf.json.images[i].mimeType != "image/ktx2") html += "<br/><img style=\"max-width:250px;\" src=\"" + gltf.textures[tidx].previewUri + "\"/>";
                    }
                    else html += "- tex not loaded";
                    break;
                }
            html += "</td>";
            html += "<td>";

            let name = gltf.json.images[i].name;
            if (name === undefined) name = gltf.json.images[i].bufferView;

            html += "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposeTexture('" + escArg(name) + "')\" class=\"treebutton\">Expose</a>";
            html += "</td>";

            html += "<tr>";
        }
        html += "</table>";
        html += "</div>";
    }

    // / //////////////////////////////////

    let numSamplers = 0;
    let numAnims = 0;
    let numKeyframes = 0;

    if (gltf.json.animations)
    {
        numAnims = gltf.json.animations.length;
        for (let i = 0; i < gltf.json.animations.length; i++)
        {
            numSamplers += gltf.json.animations[i].samplers.length;
        }
    }

    html += "<div id=\"groupAnims" + guiId + "\">Animations (" + numAnims + "/" + numSamplers + ")</div>";

    if (gltf.json.animations)
    {
        html += "<table id=\"sectionAnim" + guiId + "\" class=\"table treetable\">";
        html += "<tr>";
        html += "  <th>Name</th>";
        html += "  <th>Target node</th>";
        html += "  <th>Path</th>";
        html += "  <th>Interpolation</th>";
        html += "  <th>Keys</th>";
        html += "</tr>";

        sizes.animations = 0;

        for (let i = 0; i < gltf.json.animations.length; i++)
        {
            for (let j = 0; j < gltf.json.animations[i].samplers.length; j++)
            {
                let bufView = gltf.json.accessors[gltf.json.animations[i].samplers[j].input].bufferView;
                if (!gltf.json.bufferViews[bufView]) continue;
                if (sizeBufferViews.indexOf(bufView) == -1)
                {
                    sizeBufferViews.push(bufView);
                    sizes.animations += gltf.json.bufferViews[bufView].byteLength;
                }

                bufView = gltf.json.accessors[gltf.json.animations[i].samplers[j].output].bufferView;
                if (sizeBufferViews.indexOf(bufView) == -1)
                {
                    sizeBufferViews.push(bufView);
                    sizes.animations += gltf.json.bufferViews[bufView].byteLength;
                }
            }

            for (let j = 0; j < gltf.json.animations[i].channels.length; j++)
            {
                html += "<tr>";
                html += "  <td> Anim " + i + ": " + escHtml(gltf.json.animations[i].name) + "</td>";

                const node = gltf.nodes[gltf.json.animations[i].channels[j].target.node];
                html += "  <td>" + (node ? escHtml(node.name) : "-") + "</td>";
                html += "  <td>";
                html += gltf.json.animations[i].channels[j].target.path + " ";
                html += "  </td>";

                const smplidx = gltf.json.animations[i].channels[j].sampler;
                const smplr = gltf.json.animations[i].samplers[smplidx];

                html += "  <td>" + smplr.interpolation + "</td>";

                html += "  <td>" + gltf.json.accessors[smplr.output].count;
                numKeyframes += gltf.json.accessors[smplr.output].count;

                // html += "&nbsp;&nbsp;<a onclick=\"gui.corePatch().getOpById('" + op.id + "').showAnim('" + i + "','" + j + "')\" class=\"icon icon-search\"></a>";

                html += "</td>";

                html += "</tr>";
            }
        }

        html += "<tr>";
        html += "  <td></td>";
        html += "  <td></td>";
        html += "  <td></td>";
        html += "  <td></td>";
        html += "  <td>" + numKeyframes + " total</td>";
        html += "</tr>";
        html += "</table>";
    }
    else
    {

    }
    // / ///////////////////////

    let numCameras = 0;
    if (gltf.json.cameras) numCameras = gltf.json.cameras.length;
    html += "<div id=\"groupCameras" + guiId + "\">Cameras (" + numCameras + ")</div>";

    if (gltf.json.cameras)
    {
        html += "<table id=\"sectionCameras" + guiId + "\" class=\"table treetable\">";

        html += "<tr>";
        html += "  <th>Node</th>";
        html += "  <th>type</th>";
        html += "  <th>info</th>";
        html += "</tr>";

        for (let i = 0; i < gltf.json.cameras.length; i++)
        {
            html += "<tr>";
            html += "<td>" + escHtml(gltf.json.cameras[i].name) + "</td>";
            html += "<td>" + gltf.json.cameras[i].type + "</td>";
            html += "<td>";

            if (gltf.json.cameras[i].perspective)
            {
                html += "yfov: " + Math.round(gltf.json.cameras[i].perspective.yfov * 100) / 100;
                html += ", ";
                html += "zfar: " + Math.round(gltf.json.cameras[i].perspective.zfar * 100) / 100;
                html += ", ";
                html += "znear: " + Math.round(gltf.json.cameras[i].perspective.znear * 100) / 100;
            }
            html += "</td>";

            html += "<tr>";
        }
        html += "</table>";
    }

    let numLights = 0;
    let punctualLights = null;
    if (gltf.json.extensions && gltf.json.extensions.KHR_lights_punctual && gltf.json.extensions.KHR_lights_punctual.lights) punctualLights = gltf.json.extensions.KHR_lights_punctual.lights;
    if (punctualLights) numLights = punctualLights.length;

    html += "<div id=\"groupLights" + guiId + "\">Lights (" + numLights + ")</div>";

    if (punctualLights)
    {
        html += "<table id=\"sectionLights" + guiId + "\" class=\"table treetable\">";

        html += "<tr>";
        html += "  <th>Node</th>";
        html += "  <th>type</th>";
        html += "  <th>info</th>";
        html += "</tr>";

        for (let i = 0; i < punctualLights.length; i++)
        {
            html += "<tr>";
            html += "<td>" + escHtml(punctualLights[i].name) + "</td>";
            html += "<td>punctual: " + punctualLights[i].type + "</td>";
            html += "<td>";

            html += "<a onclick=\"gui.corePatch().getOpById('" + op.id + "').exposePunctualLight('" + escArg(punctualLights[i].name) + "','" + i + "')\" class=\"iconbutton-small tt\" data-tt=\"Trans\"><span class=\"icon icon-op\"></span></a>";

            // if (gltf.json.cameras[i].perspective)
            // {
            //     html += "yfov: " + Math.round(gltf.json.cameras[i].perspective.yfov * 100) / 100;
            //     html += ", ";
            //     html += "zfar: " + Math.round(gltf.json.cameras[i].perspective.zfar * 100) / 100;
            //     html += ", ";
            //     html += "znear: " + Math.round(gltf.json.cameras[i].perspective.znear * 100) / 100;
            // }
            html += "</td>";

            html += "<tr>";
        }
        html += "</table>";
    }

    // / ////////////////////////////////////

    let numSkins = 0;
    if (gltf.json.skins) numSkins = gltf.json.skins.length;
    html += "<div id=\"groupSkins" + guiId + "\">Skins (" + numSkins + ")</div>";

    if (gltf.json.skins)
    {
        // html += "<h3>Skins (" + gltf.json.skins.length + ")</h3>";
        html += "<table id=\"sectionSkins" + guiId + "\" class=\"table treetable\">";

        html += "<tr>";
        html += "  <th>name</th>";
        html += "  <th></th>";
        html += "  <th>total joints</th>";
        html += "</tr>";

        for (let i = 0; i < gltf.json.skins.length; i++)
        {
            html += "<tr>";
            html += "<td>" + escHtml(gltf.json.skins[i].name) + "</td>";
            html += "<td>" + "</td>";
            html += "<td>" + gltf.json.skins[i].joints.length + "</td>";
            html += "<td>";
            html += "</td>";
            html += "<tr>";
        }
        html += "</table>";
    }

    // / ////////////////////////////////////

    if (gltf.timing)
    {
        html += "<div id=\"groupTiming" + guiId + "\">Debug Loading Timing </div>";

        html += "<table id=\"sectionTiming" + guiId + "\" class=\"table treetable\">";

        html += "<tr>";
        html += "  <th>task</th>";
        html += "  <th>time used</th>";
        html += "</tr>";

        let lt = 0;
        for (let i = 0; i < gltf.timing.length - 1; i++)
        {
            html += "<tr>";
            html += "  <td>" + gltf.timing[i][0] + "</td>";
            html += "  <td>" + (gltf.timing[i + 1][1] - gltf.timing[i][1]) + " ms</td>";
            html += "</tr>";
            // lt = gltf.timing[i][1];
        }
        html += "</table>";
    }

    // / //////////////////////////

    let sizeBin = 0;
    if (gltf.json.buffers && gltf.json.buffers[0])
        sizeBin = gltf.json.buffers[0].byteLength;

    html += "<div id=\"groupBinary" + guiId + "\">File Size Allocation (" + Math.round(sizeBin / 1024) + "k )</div>";

    html += "<table id=\"sectionBinary" + guiId + "\" class=\"table treetable\">";
    html += "<tr>";
    html += "  <th>name</th>";
    html += "  <th>size</th>";
    html += "  <th>%</th>";
    html += "</tr>";
    let sizeUnknown = sizeBin;
    for (let i in sizes)
    {
        // html+=i+':'+Math.round(sizes[i]/1024);
        html += "<tr>";
        html += "<td>" + i + "</td>";
        html += "<td>" + readableSize(sizes[i]) + " </td>";
        html += "<td>" + Math.round(sizes[i] / sizeBin * 100) + "% </td>";
        html += "<tr>";
        sizeUnknown -= sizes[i];
    }

    if (sizeUnknown != 0)
    {
        html += "<tr>";
        html += "<td>unknown</td>";
        html += "<td>" + readableSize(sizeUnknown) + " </td>";
        html += "<td>" + Math.round(sizeUnknown / sizeBin * 100) + "% </td>";
        html += "<tr>";
    }

    html += "</table>";
    html += "</div>";

    tab = new CABLES.UI.Tab("GLTF " + CABLES.basename(inFile.get()), { "icon": "cube", "infotext": "tab_gltf", "padding": true, "singleton": false });
    gui.mainTabs.addTab(tab, true);

    tab.addEventListener("close", closeTab);
    tab.html(html);

    document.getElementById("gltfsearchnodes").addEventListener("input", () =>
    {
        clearTimeout(nodeFilterTo);
        nodeFilter = document.getElementById("gltfsearchnodes").value;
        nodeFilterTo = setTimeout(() =>
        {
            maxChilds = 9999999;

            closeTab();
            printInfo();
        }, 500);
    });

    CABLES.UI.Collapsable.setup(ele.byId("groupNodes" + guiId), ele.byId("sectionNodes" + guiId), false);
    CABLES.UI.Collapsable.setup(ele.byId("groupMaterials" + guiId), ele.byId("materialtable" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupAnims" + guiId), ele.byId("sectionAnim" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupMeshes" + guiId), ele.byId("meshestable" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupCameras" + guiId), ele.byId("sectionCameras" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupImages" + guiId), ele.byId("sectionImages" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupSkins" + guiId), ele.byId("sectionSkins" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupBinary" + guiId), ele.byId("sectionBinary" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupTiming" + guiId), ele.byId("sectionTiming" + guiId), true);
    CABLES.UI.Collapsable.setup(ele.byId("groupLights" + guiId), ele.byId("sectionLights" + guiId), true);

    gui.maintabPanel.show(true);
}

function readableSize(n)
{
    if (n > 1024) return Math.round(n / 1024) + " kb";
    if (n > 1024 * 500) return Math.round(n / 1024) + " mb";
    else return n + " bytes";
}
