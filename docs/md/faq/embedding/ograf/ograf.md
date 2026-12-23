# OGraf

Cables patches can be integrated into other tools that support the [OGraf](https://ograf.ebu.io/) standard.

You can use the [Ops.Team.OGraf](https://cables.gl/ops/Ops.Team.OGraf) ops to delegate control to
any external tool implementing the standard.

## Workflow

Use [Ops.Team.OGraf.OGraf](https://cables.gl/op/Ops.Team.OGraf.OGraf) to make your patch generate
an OGraf manifest and the runner when building (`npm run build:ograf` via [cables-cli](../../../6_3_commandline/2_builder/builder)).

You can then use ops like [Ops.Team.OGraf.OGrafPropertyNumber](https://cables.gl/op/Ops.Team.OGraf.OGrafPropertyNumber) or
[Ops.Team.OGraf.OGrafPropertyString](https://cables.gl/op/Ops.Team.OGraf.OGrafPropertyString) to get
variables set by the external tool. [Ops.Team.OGraf.OGrafCustomAction](https://cables.gl/op/Ops.Team.OGraf.OGrafCustomAction) will give you
a trigger that will show up as a custom action in your OGraf-Tool.

Your cables patch supports "realtime" and "non-realtime" mode, tools like Davinci Resolve run the
patch in "non-realtime".

### Standalone

In the [standalone version](../../../6_2_standalone/standalone) of cables, the Export tab will give you the option
to create an Ograf export next to your patch. You can also use Cmd/Ctrl-P and search for "ograf" to quickly
update your manifest and patch to test directly in your OGraf-Tool.

## Timing

The OGraf op connects the timing of the external tool to the cables [timeline](../../3_tools/timeline/animation).
Scrubbing, skipping, and durations are all handled via timeline events in cables, use [Ops.TimeLine.TimeLineTime](https://cables.gl/op/Ops.TimeLine.TimeLineTime)
to sync with your animations and playback.

If you are in "realtime" mode or animations don't have to be synced on the frame, using [Timer](https://cables.gl/op/Ops.Anim.Timer_v2) will also work.

## Settings

The OGraf manifest let's the user define some settings for each property, these can be set in
the op in the parameter panel and will then be exported to the OGraf manifest. All these values
are purely informational to OGraf and should be set and respected while creating your patch. (e.g duration of animations).

All the ops come with some ports that define how the variable will be shown in the tool:

- name (internal name of the property)
- title (displayed name)
- description (longer description of the property)
- hidden (show this in the external tool)
- order (position in the menu of the external tool)

Some ops also define bounds and/or defaults for the values that can be set in your Ograf-Tool, like:

- default (a default value for the property)
- duration (length of the action/animation to be played)
- minimum
- maximum

It is up to the external tool to respect these settings. It is up to you to handle things like duration
of animations.

## Steps

Some tools support [steps](https://ograf.dev/spec#steps) that can play and skip multiple parts of an
OGraf graphic. Use [Ops.Team.OGraf.OGrafSteps](https://cables.gl/op/Ops.Team.OGraf.OGrafSteps) to
define steps and their length in your patch, then use the output set by the OGraf-Tool to switch your
scenes (e.g. using [RouteTrigger](https://cables.gl/op/Ops.Trigger.RouteTrigger_v2)).

## Variables

Connect the OGrafProperty-Ops to variables in your patch so you can test the state of the patch while
patching and then also from the external tool.
