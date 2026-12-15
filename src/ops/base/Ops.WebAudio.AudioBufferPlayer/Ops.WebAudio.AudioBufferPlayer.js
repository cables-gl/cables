const audioCtx = CABLES.WEBAUDIO.createAudioContext(op);

// input ports
const audioBufferPort = op.inObject("Audio Buffer");
const playPort = op.inBool("Start / Stop", false);
const startTimePort = op.inFloat("Start Time", 0);
const stopTimePort = op.inFloat("Stop Time", 0);
const offsetPort = op.inFloat("Offset", 0);
const autoPlayPort = op.inBool("Autoplay", false);
const loopPort = op.inBool("Loop", false);
const detunePort = op.inFloat("Detune", 0);
const inResetStart = op.inTriggerButton("Restart");
const playbackRatePort = op.inFloat("Playback Rate", 1);

// output ports
const audioOutPort = op.outObject("Audio Out");
const outEnded = op.outBool("Finished", false);

// vars
let source = null;
let sourceStarted = false;

// change listeners
audioBufferPort.onChange = function ()
{
    createAudioBufferSource();
    outEnded.set(false);
    if (
        (autoPlayPort.get() && audioBufferPort.get()) ||
        (playPort.get() && audioBufferPort.get())
    )
    {
        start(startTimePort.get());
    }
};
playPort.onChange = function ()
{
    if (source)
    {
        if (playPort.get())
        {
            const startTime = startTimePort.get() || 0;
            start(startTime);
            outEnded.set(false);
        }
        else
        {
            const stopTime = stopTimePort.get() || 0;
            stop(stopTime);
        }
    }
};
loopPort.onChange = function ()
{
    if (source)
    {
        source.loop = !!loopPort.get();
    }
};

detunePort.onChange = setDetune;

function setDetune()
{
    if (source)
    {
        const detune = detunePort.get() || 0;
        if (source.detune)
        {
            source.detune.setValueAtTime(
                detune,
                audioCtx.currentTime
            );
        }
    }
}

playbackRatePort.onChange = setPlaybackRate;

function setPlaybackRate()
{
    if (source)
    {
        const playbackRate = playbackRatePort.get() || 0;
        if (playbackRate >= source.playbackRate.minValue && playbackRate <= source.playbackRate.maxValue)
        {
            source.playbackRate.setValueAtTime(
                playbackRate,
                audioCtx.currentTime
            );
        }
    }
}

inResetStart.onTriggered = function ()
{
    if (source)
    {
        if (playPort.get())
        {
            stop(0);
            setTimeout(function ()
            {
                start(0);
            }, 30);
        }
    }
};
// functions
function createAudioBufferSource()
{
    if (source) stop(0);
    source = audioCtx.createBufferSource();
    sourceStarted = false;
    const buffer = audioBufferPort.get();
    if (buffer)
    {
        source.buffer = buffer;
    }
    source.onended = onPlaybackEnded;
    source.loop = loopPort.get();
    setPlaybackRate();
    setDetune();
    audioOutPort.set(source);
}

function start(time)
{
    try
    {
        source.start(time, offsetPort.get()); // 0 = now
        sourceStarted = true;
    }
    catch (e)
    {
        op.logError(e);
    } // already playing!?
}

function stop(time)
{
    try
    {
        if (sourceStarted) source.stop(time); // 0 = now
        sourceStarted = false;
    }
    catch (e)
    {
        op.logError(e);
    } // not playing!?
}

function onPlaybackEnded()
{
    outEnded.set(true);
    createAudioBufferSource(); // we can only play back once, so we need to create a new one
}
