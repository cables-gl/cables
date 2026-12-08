const port_9k87dkc02 = op.inObject("9k87dkc02");
port_9k87dkc02.setUiAttribs({ "title": "Texture 1" });

const port_s3jcqnm3k = op.inFloat("s3jcqnm3k", 3);
port_s3jcqnm3k.setUiAttribs({ "title": "threshold" });

const port_vn9955vei = op.outNumber("vn9955vei");
port_vn9955vei.setUiAttribs({ "title": "Success", "display": "bool" });

op.initInnerPorts = function (addedOps)
{
    for (let i = 0; i < addedOps.length; i++)
    {
        if (addedOps[i].innerInput)
        {
            const innerOut_9k87dkc02 = addedOps[i].outObject("innerOut_9k87dkc02");
            innerOut_9k87dkc02.setUiAttribs({ "title": "Texture 1" });
            port_9k87dkc02.on("change", (a, v) => { innerOut_9k87dkc02.setRef(a); });

            const innerOut_s3jcqnm3k = addedOps[i].outNumber("innerOut_s3jcqnm3k");
            innerOut_s3jcqnm3k.set(port_s3jcqnm3k.get());
            innerOut_s3jcqnm3k.setUiAttribs({ "title": "threshold" });
            port_s3jcqnm3k.on("change", (a, v) => { innerOut_s3jcqnm3k.set(a); });

        }
        if (addedOps[i].innerOutput)
        {
            const innerIn_vn9955vei = addedOps[i].inFloat("innerIn_vn9955vei");
            innerIn_vn9955vei.setUiAttribs({ "title": "Success" });
            innerIn_vn9955vei.on("change", (a, v) => { port_vn9955vei.set(a); });

        }
    }
};
