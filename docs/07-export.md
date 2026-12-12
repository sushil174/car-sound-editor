# Step 7: export

**Export sounds.zip** saves everything a game needs from the editor in one file. **Save drive as WAV**, in the recording panel, renders the loaded recording to a file you can play anywhere.

## What's in sounds.zip

```
sounds.json
shots/<preset>/landing-hard.wav   landing-soft.wav
shots/<preset>/bump-stop-hard.wav ...
shots/<preset>/shift-*.wav
shots/<preset>/hit-wood-*.wav  hit-metal-*.wav  hit-stone-*.wav  hit-plastic-*.wav
drive-<preset>.wav                (only when a recording is loaded)
```

- **sounds.json** holds every preset: `{ format: "car-sound-editor-sounds", version: 1, defaults, presets }`. `defaults` maps each vehicle to its first preset, as the editor picks it. The preset you're editing goes in with your unsaved changes. A game that synthesises its engine sound live, like this editor does, reads its settings from here.
- **One-shots** are rendered at two strengths for every preset: hard (strength 1) and soft (0.35). Strength changes a shot's pitch and length, not just its volume (see [step 4](04-one-shots.md)). With two takes, a game can pick one by how hard the hit was and scale the volume between them.
- **drive-*.wav** is the whole recording through engine, tyres, wind and one-shots, with the preset you're editing. It's for listening to a drive outside the browser, or comparing renders.

All WAVs are 44.1 kHz, 16-bit, mono.

## How the renders work

Everything renders in an `OfflineAudioContext`, faster than real time, with the same worklets the editor plays live. The export has no second copy of the synthesis.

- **One-shots:** one short context per shot. The shot is passed in `processorOptions.fire`, so it starts at sample 0. Each file runs for the shot's length plus 50 ms.
- **Drive:**
  - The engine, tyres and shots nodes all play into one context.
  - Every telemetry frame is scheduled up front as `setValueAtTime` on the rpm, throttle and tyre params. These are k-rate params, so they update every 128 samples (2.9 ms), the same as live.
  - The recording's events go through a `ShotMaker`, so bursts merge as they do live.
  - The resulting shots are handed to the shots worklet with an `at` time. The worklet now holds a shot with `at` in the future in a waiting list, and starts it on the first block at or after that time. Live shots have no `at` and start at once, as before.
  - A drive switching vehicle partway (V in the playground) is rendered with one preset throughout.
- **Speed:** the 8.5 s test drive plus all 56 one-shots for the four presets render in about half a second.

The zip is written by [src/export.js](../src/export.js) itself, with no library. Files are stored uncompressed, since WAVs barely compress. Any unzip tool opens it.

## Not here yet

**Engine loops.** The engine isn't exported as audio, only as settings. The usual way to play an engine from samples is a set of loops at several rpm values, on and off throttle, crossfaded by the game. That fights the 8-bit style, which keeps moving, and the editor's synthesis can run live in the browser instead. If the Godot version needs samples, this is where they'd go.

> **Later change (step 8):** drive renders include the turbo, supercharger and gear whine. Each preset in sounds.json carries `turbo`, `supercharger` and `gearWhine`, filled with level-0 defaults where missing. The render is still heard from inside the vehicle ([step 9](09-listener.md)).

> **Later change (step 10):** the zip's layout changed. The one-shots moved to `wav/<preset>/`, and `sounds.json` moved into `sound/`, alongside the code that plays it. See [10-sound-package.md](10-sound-package.md). Drive renders use the sound gearbox for vehicles without one ([step 11](11-every-vehicle.md)).
