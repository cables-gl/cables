const
    geometry = op.inObject("Geometry", null, "geometry"),
    outGeom = op.outObject("Result"),
    doFlip = op.inBool("Flip", true);

doFlip.onChange =
    geometry.onChange = flip;

function flip()
{
    let oldGeom = geometry.get();

    if (!oldGeom)
    {
        outGeom.set(null);
        return;
    }

    let geom = oldGeom.copy();

    if (doFlip.get()) geom.flipVertDir();

    outGeom.set(null);
    outGeom.set(geom);
}
