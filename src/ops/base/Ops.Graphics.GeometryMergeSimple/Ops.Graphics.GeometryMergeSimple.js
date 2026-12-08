const
    inGeom = op.inObject("Geometry", null, "geometry"),
    inGeom2 = op.inObject("Geometry 2", null, "geometry"),
    outGeom = op.outObject("Geometry Result", null, "geometry");

op.toWorkPortsNeedToBeLinked(inGeom);

let geom = new CGL.Geometry(op.name);
outGeom.set(geom);

inGeom.onChange =
    inGeom2.onChange =
    function ()
    {
        if (inGeom.get() || inGeom2.get())
        {
            geom = new CGL.Geometry(op.name);
            if (inGeom.get())
            {
                geom = inGeom.get().copy();
            }
            if (inGeom2.get()) geom.merge(inGeom2.get());
            outGeom.set(null);
            outGeom.set(geom);
        }
    };
