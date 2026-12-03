const port_pjt7yb40l = op.inObject("pjt7yb40l", null, "sg_vec4");
port_pjt7yb40l.setUiAttribs({ title: "color", objType: "sg_vec4" });

const port_b0da9phl4 = op.outObject("b0da9phl4", null, "texture");
port_b0da9phl4.setUiAttribs({ title: "texture", display: "texture", objType: "texture" });

op.initInnerPorts = function (addedOps)
{
    for (let i = 0; i < addedOps.length; i++)
    {
        if (addedOps[i].innerInput)
        {
            const innerOut_pjt7yb40l = addedOps[i].outObject("innerOut_pjt7yb40l", null, "sg_vec4");
            innerOut_pjt7yb40l.setRef(port_pjt7yb40l.get());
            innerOut_pjt7yb40l.setUiAttribs({ title: "color" });
            port_pjt7yb40l.on("change", (a, v) => { innerOut_pjt7yb40l.setRef(a); });

        }
        if (addedOps[i].innerOutput)
        {
            const innerIn_b0da9phl4 = addedOps[i].inObject("innerIn_b0da9phl4", null, "texture");
            innerIn_b0da9phl4.setUiAttribs({ title: "texture" });
            innerIn_b0da9phl4.on("change", (a, v) => { port_b0da9phl4.setRef(a); });

        }
    }
};
