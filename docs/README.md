# Car Sound Editor: docs

One doc per step, as in the playground. The plan this follows is in the playground's [docs/game/sound-tool.md](https://github.com/sushil174/car-playground/blob/main/docs/game/sound-tool.md).

| Step | What | In short |
|---|---|---|
| [1](01-engine.md) | An engine | One pulse per cylinder firing, through an exhaust pipe and muffler, in an `AudioWorklet`; two presets (monster truck V8, car inline-4); played by hand, from a telemetry recording, or live from the playground |
| [2](02-chip-engine.md) | An 8-bit engine | Square, triangle and noise voices like an old console's sound chip, kept moving by a chug per firing, wobble and vibrato; 4-bit volumes, low bits and sample rate; the default style now, step 1's kept as "pulse" |

## Files

| File | What it does |
|---|---|
| [index.html](../index.html), [style.css](../style.css) | The page: source panel, spectrum, timeline, preset panel |
| [src/main.js](../src/main.js) | Wires the page together: sources, presets, audio, drawing |
| [src/audio/engine-worklet.js](../src/audio/engine-worklet.js) | The engine synthesis, sample by sample (step 1) |
| [src/audio/chip-worklet.js](../src/audio/chip-worklet.js) | The 8-bit engine (step 2) |
| [src/audio/Engine.js](../src/audio/Engine.js) | A worklet as an audio node, picked by the preset's style: rpm and throttle in, sound out (steps 1, 2) |
| [src/sources.js](../src/sources.js) | A telemetry recording, played back; the live telemetry channel (step 1) |
| [src/ui/Sliders.js](../src/ui/Sliders.js), [Spectrum.js](../src/ui/Spectrum.js), [Timeline.js](../src/ui/Timeline.js) | Sliders, the spectrum view, the recording's timeline (step 1) |
| [presets/](../presets/) | One JSON file per engine; `index.json` lists them, the first for each vehicle is its default (steps 1, 2) |
