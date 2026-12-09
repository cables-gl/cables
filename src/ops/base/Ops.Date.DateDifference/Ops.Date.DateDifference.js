const
    ts1 = op.inFloat("Timestamp 1"),
    ts2 = op.inFloat("Timestamp 2"),
    stopAtZero = op.inBool("Stop at 0"),
    outYear = op.outNumber("Year"),
    outMonth = op.outNumber("Month"),
    outDay = op.outNumber("Day"),
    outHours = op.outNumber("Hours"),
    outMinutes = op.outNumber("Minutes"),
    outSeconds = op.outNumber("Seconds"),
    outMilliSeconds = op.outNumber("Milliseconds"),
    outDiff = op.outNumber("Diff");

ts1.onChange = update;
ts2.onChange = update;

function update()
{
    let d = new Date(ts1.get() - ts2.get());
    outDiff.set(d.getTime());
    if (stopAtZero.get())
    {
        if (d.getTime() < 0) d = new Date(0);
    }

    outMilliSeconds.set(d.getUTCMilliseconds());
    outSeconds.set(d.getUTCSeconds());
    outMinutes.set(d.getUTCMinutes());
    outHours.set(d.getUTCHours());
    outDay.set(d.getUTCDate() - 1);
    outMonth.set(d.getUTCMonth());
    outYear.set(d.getUTCFullYear() - 1970);
}
