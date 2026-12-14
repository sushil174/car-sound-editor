# Car Sound Editor: docs

One doc per step, as in the playground. The plan this follows is in the playground's [docs/game/sound-tool.md](https://github.com/sushil174/car-playground/blob/main/docs/game/sound-tool.md).

| Step | What | In short |
|---|---|---|
| [1](01-engine.md) | An engine | One pulse per cylinder firing, through an exhaust pipe and muffler, in an `AudioWorklet`; two presets (monster truck V8, car inline-4); played by hand, from a telemetry recording, or live from the playground |
| [2](02-chip-engine.md) | An 8-bit engine | Square, triangle and noise voices like an old console's sound chip, kept moving by a chug per firing, wobble and vibrato; 4-bit volumes, low bits and sample rate; the default style now, step 1's kept as "pulse" |
| [3](03-tyres-and-wind.md) | Tyres and wind | Squeal from sliding, wheelspin and locked wheels; rolling and crunch per surface (asphalt squeals, dirt crunches, mud squishes); wind with speed²; all from the telemetry's wheels |
| [4](04-one-shots.md) | One-shots | Landing thuds, bump-stop knocks, shift clicks, and hits by material (wood, metal, stone, plastic), scaled by how hard; bursts merged; played as a recording passes them or live; test buttons |
| [5](05-engine-view.md) | The engine view | A pixel-art engine in the middle of the page: pistons on a slowed-down crank in the preset's firing order, chamber colours by stroke, throttle valve, pipes and muffler from the sliders, puffs per firing, wheel, tyre smoke, surface; bounces and shakes on one-shots |
| [6](06-ab-compare.md) | A/B compare | Pin a copy as A, edit B, flip with the B key while a recording plays; the panel lists what differs |
| [7](07-export.md) | Export | sounds.zip: every preset as sounds.json, each one-shot as hard and soft WAVs, the loaded drive rendered; all offline with the live worklets |
| [8](08-turbo-and-whine.md) | Turbo and whine | Turbo whistle with lag and a blow-off when you lift, supercharger whine with rpm, gear whine with road speed (louder in reverse); a turbo, blower and gearbox in the engine view |
| [9](09-listener.md) | Where you're listening from | In the car, chasing, or trackside as it drives past: delay by distance (so Doppler for free), quieter and duller far away; echo for street, tunnel, garage |
| [10](10-sound-package.md) | The sound package | The export's `sound/` folder: sounds.json plus the code that plays it (`VehicleSound`), a drop-in for any web game; the playground uses it |
| [11](11-every-vehicle.md) | Every vehicle | A sound-only gearbox for vehicles without one (rpm from speed and throttle, shifts and clicks); 8-bit presets for the motorbike, tuk-tuk, pickup, truck, tow truck, 6x6, tank and bulldozer |
| [12](12-easier-on-the-ears.md) | Easier on the ears | A master low-pass and compressor on the whole mix; softer firing attacks, less fizz, lower whistles; same loudness with a third less spike and treble |
| [13](13-thump-engine.md) | The thump engine | The default now, after dropping 8-bit: a kick and a push per firing, ending before the next, through the exhaust pipe; jitter in timing, level and pitch; intake, ticking, grit, presence; on and off throttle differ; a preset per vehicle |
| [14](14-softer-tyres.md) | Softer tyres | A slide on asphalt was the sharpest sound: its rubber noise is low-passed, its chatter smooth, it eases in with the slide, and every preset's squeal is lower and quieter |

Research: [what makes car sound in games good to listen to](research/car-sound-in-games.md). Written after dropping the 8-bit style, to decide how to rebuild the engine.

## Files

| File | What it does |
|---|---|
| [index.html](../index.html), [style.css](../style.css) | The page: source panel, engine view, spectrum, timeline, preset panel with A/B and export |
| [src/main.js](../src/main.js) | Wires the page together: sources, presets, A/B compare, audio, drawing, export buttons |
| [src/audio/engine-worklet.js](../src/audio/engine-worklet.js) | The engine synthesis, sample by sample (step 1) |
| [src/audio/chip-worklet.js](../src/audio/chip-worklet.js) | The 8-bit engine (step 2) |
| [src/audio/thump-worklet.js](../src/audio/thump-worklet.js) | The thump engine (step 13) |
| [src/audio/Engine.js](../src/audio/Engine.js) | A worklet as an audio node, picked by the preset's style: rpm and throttle in, sound out (steps 1, 2) |
| [src/audio/extras-worklet.js](../src/audio/extras-worklet.js), [Extras.js](../src/audio/Extras.js), [src/extras.js](../src/extras.js) | Turbo, blow-off, supercharger and gear whine; their defaults; a frame into their inputs (step 8) |
| [src/audio/listener-worklet.js](../src/audio/listener-worklet.js), [Listener.js](../src/audio/Listener.js) | The listener: delay by distance, volume, air, echo; the rooms (step 9) |
| [src/audio/Master.js](../src/audio/Master.js) | The whole mix, last: low-pass and compressor (step 12) |
| [src/audio/road-worklet.js](../src/audio/road-worklet.js), [Road.js](../src/audio/Road.js) | Tyres and wind: squeal, rolling, crunch, wind (step 3) |
| [src/road.js](../src/road.js) | A telemetry frame into the tyre sound's inputs; the default surfaces (step 3) |
| [src/audio/shots-worklet.js](../src/audio/shots-worklet.js), [Shots.js](../src/audio/Shots.js) | One-shots: a pitch-dropping tone and noise burst per recipe, now or at a set time (steps 4, 7) |
| [src/shots.js](../src/shots.js) | The one-shot recipes and materials; events into sounds, bursts merged (step 4) |
| [src/export.js](../src/export.js) | Offline renders of one-shots and drives, WAV encoding, the zip with the sound package, sounds.json (steps 7, 10) |
| [src/VehicleSound.js](../src/VehicleSound.js) | A vehicle's whole sound for a game: frames and events in, sound out (step 10) |
| [src/gearbox.js](../src/gearbox.js) | The sound gearbox: rpm and gear for vehicles whose telemetry has none (step 11) |
| [src/sources.js](../src/sources.js) | A telemetry recording, played back, with the events it passes; the live telemetry channel (steps 1, 4) |
| [src/ui/EngineView.js](../src/ui/EngineView.js) | The engine drawing, following the sound's inputs and events (step 5) |
| [src/ui/Sliders.js](../src/ui/Sliders.js), [Spectrum.js](../src/ui/Spectrum.js), [Timeline.js](../src/ui/Timeline.js) | Sliders, the spectrum view, the recording's timeline with squeal (steps 1, 3) |
| [presets/](../presets/) | One JSON file per engine, twelve now; `index.json` lists them, the first for each vehicle is its default (steps 1, 2, 11) |
