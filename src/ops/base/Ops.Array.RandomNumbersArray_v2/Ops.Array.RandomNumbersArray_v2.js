const
    numValues = op.inInt("numValues", 10),
    min = op.inFloat("Min", 0),
    max = op.inFloat("Max", 1),
    seed = op.inFloat("random seed"),
    values = op.outArray("values", 100),
    outArrayLength = op.outNumber("Array length"),
    inInteger = op.inBool("Integer", false);

values.ignoreValueSerialize = true;
op.setPortGroup("Value Range", [min, max]);
op.setPortGroup("", [seed]);

max.onChange =
    min.onChange =
    numValues.onChange =
    seed.onChange =
    values.onLinkChanged =
    inInteger.onChange = init;

var arr = [];
init();

function init()
{
    Math.randomSeed = seed.get();
    var isInteger = inInteger.get();

    var arrLength = arr.length = Math.abs(parseInt(numValues.get()));
    if (arrLength === 0)
    {
        values.set(null);
        outArrayLength.set(0);
        return;
    }
    if (!isInteger)
    {
        for (var i = 0; i < arrLength; i++)
        {
            arr[i] = Math.seededRandom() * (max.get() - min.get()) + parseFloat(min.get());
        }
    }
    else
    {
        for (var i = 0; i < arrLength; i++)
        {
            arr[i] = Math.floor(Math.seededRandom() * (max.get() - min.get()) + parseFloat(min.get()));
        }
    }

    values.set(null);
    values.set(arr);
    outArrayLength.set(arrLength);
};
