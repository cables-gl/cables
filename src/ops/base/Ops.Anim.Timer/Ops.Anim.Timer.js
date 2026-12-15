var playPause = op.inBool("Play", true);
var reset = op.inTriggerButton("Reset");
var outTime = op.outNumber("Time");
var inSpeed = op.inFloat("Speed", 1);

var timer = new CABLES.Timer();

playPause.onChange = setState;
setState();

function setState()
{
    if (playPause.get())
    {
        timer.play();
        op.patch.addOnAnimFrame(op);
    }
    else
    {
        timer.pause();
        op.patch.removeOnAnimFrame(op);
    }
}

reset.onTriggered = function ()
{
    timer.setTime(0);
    outTime.set(0);
};

op.onAnimFrame = function ()
{
    timer.update();
    outTime.set(timer.get() * inSpeed.get());

};
