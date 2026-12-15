const
    format = op.inString('Format', "hello $a, $b $c und $d"),
    a = op.inString('String A', 'world'),
    b = op.inString('String B', 1),
    c = op.inString('String C', 2),
    d = op.inString('String D', 3),
    e = op.inString('String E'),
    f = op.inString('String F'),
    result = op.outNumber("Result");

format.onChange =
    a.onChange =
    b.onChange =
    c.onChange =
    d.onChange =
    e.onChange =
    f.onChange = update;

update();

function update()
{
    var str = format.get() || '';
    if (typeof str != 'string')
        str = '';

    str = str.replace(/\$a/g, a.get());
    str = str.replace(/\$b/g, b.get());
    str = str.replace(/\$c/g, c.get());
    str = str.replace(/\$d/g, d.get());
    str = str.replace(/\$e/g, e.get());
    str = str.replace(/\$f/g, f.get());

    result.set(str);
}
