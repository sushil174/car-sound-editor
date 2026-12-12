# Step 1: An engine

**Goal:** an engine sound that follows the playground's rpm and throttle, made from nothing but numbers. Nothing is recorded: each cylinder firing is a pulse of pressure, and the exhaust shapes those pulses into an engine's sound. Two presets come with it: the monster truck's V8 and the car's inline-4.

It can be driven three ways:
- **By hand:** rpm and throttle sliders.
- **From a recording:** a telemetry file saved in the playground with P (playground step 26).
- **Live:** the playground sends its telemetry as you drive (O there).

**Code:**
- [src/audio/engine-worklet.js](../src/audio/engine-worklet.js): the synthesis, in an `AudioWorklet`
- [src/audio/Engine.js](../src/audio/Engine.js): it as an audio node, with `rpm` and `throttle` parameters
- [src/sources.js](../src/sources.js): recording playback and the live channel
- [src/main.js](../src/main.js), [src/ui/](../src/ui/), [index.html](../index.html): the page
- [presets/](../presets/): the two engines

## 1. Why an AudioWorklet

An engine's sound is its firing pulses, and their timing must be exact to the sample. A V8 at 6000 rpm fires 400 times a second, 110 samples apart. Timers on the page jitter by milliseconds, which would smear that into noise.

An `AudioWorklet` runs on the audio thread and fills every block of 128 samples itself, so each pulse lands on the right sample. The page only sets two `AudioParam`s, rpm and throttle, as often as it likes; the worklet glides to them over about 15 ms.

The same worklet works in an `OfflineAudioContext`, rendering faster than real time. The tests below use it, and later the export will (sound-tool plan, section 6).

## 2. The crank and the firings

The worklet keeps a crank angle. One engine cycle is 720° of crank (two turns: a four-stroke fires each cylinder once every two turns). Each sample it moves on by `rpm / 60 × 360 / sampleRate` degrees.

A preset lists where in those 720° each cylinder fires, and which exhaust bank it goes to:

| Engine | Firing angles | Banks |
|---|---|---|
| Inline-4 (car) | 0, 180, 360, 540 | All one |
| Cross-plane V8 (monster truck) | 0, 90, 180 … 630: every 90° | L R R L R L L R |

When the crank passes an angle, that cylinder fires a pulse.

**The V8's burble comes from the banks.** Together the eight firings are even, one every 90°. But each bank gets its four at uneven gaps (90°, 180°, 270°…), because of the cross-plane crank and the firing order 1-8-4-3-6-5-7-2. Each bank has its own pipe, so each pipe carries a lumpy rhythm. That's the classic V8 sound.

## 3. A pulse

Each firing starts a short burst:

```
pulse(t) = amp × e^(−t / decay) × ((1 − noise) × sin(2π × pitch × t) + noise × random)
```

- **pitch, decay:** the burst's tone and length. Longer and lower is a deeper, softer engine.
- **noise:** how much of it is hiss rather than tone.
- **amp:** the pulse's strength:
  - **Load:** `offLoad + (1 − offLoad) × throttle`. Off the throttle the cylinders burn little, so the pulses are weak.
  - **Cylinder variation:** each cylinder is a little stronger or weaker than the others, fixed per preset (from its `seed`). An engine with perfectly equal cylinders sounds like a buzzer.
  - **Jitter:** a little randomness on each firing.
- **Bite:** the pulse's pitch rises with the throttle, `pitch × (1 + bite × throttle)`. Under load an engine sounds harsher, not only louder.
- **Lope:** a lumpy idle, as from a big camshaft. Below 3000 rpm each pulse is shifted a few milliseconds and its strength varied, more so the lower the rpm.
- **Crackle:** off the throttle above 2500 rpm, a firing sometimes adds a short, sharp pop (fuel burning in the exhaust).

## 4. The exhaust

The pulses go into a **pipe**, one per bank. A pipe open at the far end sends each pulse back inverted after the round trip (`2 × length / 343 m/s`), so it rings at odd multiples of `343 / (4 × length)`. The V8's 1.8 m pipe rings at 48, 143, 238 Hz….
- **Pipe resonance:** how much comes back each trip.
- **Pipe damping:** how much the trip dulls it (a low-pass in the loop).
- **Second bank longer by:** the V8's other pipe is 0.4 m longer, so the two banks ring differently.

Then the **muffler**, a low-pass filter. It **opens with the throttle**: `cutoff × (1 + open × throttle)`.

**The intake:** hiss through a band-pass filter, rising in pitch with rpm and in level with throttle and rpm.

**Output:** a DC blocker (the pulses lean positive), then **drive**: soft saturation, `tanh(drive × x) / drive`. More drive is a rougher, louder engine. Then the volume.

## 5. Measured

Each engine rendered offline for 1.5 s at steady rpm and throttle, the last second analysed:
- **Repeats at:** the strongest repeat in the sound, by autocorrelation.
- **Regularity:** how strong that repeat is, 1 = perfectly regular.
- **Brightness:** the spectral centroid: where the sound's energy sits, on average.

| Engine | rpm | Throttle | Firing | Repeats at | Regularity | Level (RMS) | Brightness |
|---|---|---|---|---|---|---|---|
| V8 | 800 | 0 | 53 Hz | 26.5 Hz | 0.44 | 0.020 | 161 Hz |
| V8 | 3000 | 0 | 200 Hz | 25 Hz (a cycle) | 0.98 | 0.037 | 247 Hz |
| V8 | 3000 | 1 | 200 Hz | 25 Hz | 0.97 | 0.121 | 325 Hz |
| V8 | 6000 | 1 | 400 Hz | 50 Hz (a cycle) | 0.93 | 0.120 | 387 Hz |
| Inline-4 | 800 | 0 | 27 Hz | 26.7 Hz | 0.99 | 0.015 | 258 Hz |
| Inline-4 | 3000 | 0 | 100 Hz | 25 Hz (a cycle) | 1.00 | 0.031 | 265 Hz |
| Inline-4 | 3000 | 1 | 100 Hz | 100 Hz | 0.98 | 0.094 | 442 Hz |
| Inline-4 | 6000 | 1 | 200 Hz | 50 Hz (a cycle) | 0.99 | 0.144 | 449 Hz |

What the table shows:
- **The timing is exact.** The sound repeats once per engine cycle (`rpm / 120`): 25 Hz at 3000 rpm, 50 Hz at 6000. A cycle is the true period, because each cylinder is slightly different.
- **The V8's idle is lumpy:** regularity 0.44 at 800 rpm, where the inline-4 is 0.99. That's the lope.
- **The throttle makes it louder:** about 3 times the level at 3000 rpm.
- **It also makes it brighter,** thanks to bite and the opening muffler: the V8 from 247 to 325 Hz, the inline-4 from 265 to 442 Hz. Before bite was added, the V8 only went from 251 to 276 Hz: louder, but hardly harsher.
- **Nothing breaks:** no NaN values, and peaks stay under 0.35.

**In the page,** checked in a browser:
- **By hand:** the rpm slider reaches the engine.
- **Recording:** the playground's car recording picks the car's preset by itself. The rpm, throttle and gear follow it, and the timeline shows its rpm and events.
- **Live:** the playground loaded in the same browser, with O pressed and the monster truck driven. The editor switched to the V8 and followed it: 4319 rpm at full throttle, 130 frames in.

These numbers say the engine is built right. Whether it **sounds** right is for your ears: tune the presets by listening, and save them.

## 6. The page

- **Left: the source and the readout.** The rpm, throttle, gear, speed and firing frequency right now.
- **Middle: the spectrum,** 30 Hz to 10 kHz on a log scale. The orange line is the firing frequency, the pink one half of it. The peaks should follow them as the rpm changes.
- **Bottom: the timeline** of a loaded recording. The rpm is in green and the throttle in purple. Events are marked: shift (blue), landing (orange), impact (red), bump stop (yellow). Click or drag it to seek.
- **Right: the preset.** Every value as a slider, live. **Save** downloads it as JSON. **Load** opens one, replacing a preset of the same name.
- **A recording or live drive picks the preset made for its vehicle** (`"vehicle": "Monster"` in the preset), and switches when the driver switches vehicle in the playground.
- A vehicle without an engine in the playground (no gearbox yet) just idles.

**Keys:** Space plays or pauses the recording; M mutes.

## Running it

The live link is a `BroadcastChannel`, which only joins pages at the same address. So serve the folder holding both repos, and open both from it:

```
cd ~/personal && python3 -m http.server 8000
```

Then open http://localhost:8000/car-sound-editor/ and http://localhost:8000/car-playground/.

## Things to try

1. **By hand, the V8 at 800 rpm:** hear the lope. Then Lope 0: a smooth idle.
2. **The V8 with Second bank longer by 0:** both banks ring the same, and the burble thins.
3. **Cylinder variation 0:** the engine turns into a buzzer. Then 0.3: a tired old engine.
4. **Pipe length 0.5, then 3:** a short, rasping pipe, then a long, boomy one.
5. **Live, the monster truck flat out from a standstill:** the clutch holding 2500 rpm, then each shift's dip.
6. **Live, on the playground's ice:** the revs flare and the limiter stutters.
7. **A recording on loop:** change one slider at a time and hear only that change.

## Limits

- **Only the engine.** Tyres, squeal, wind and the one-shots (impacts, landings, shifts) are the next steps.
- **Mono.**
- **Only the car and monster truck have engines in the playground** (its step 25). Recordings of other vehicles have no rpm, so they idle.
- **No export yet.** WAV loops for the games come later (sound-tool plan, section 6).
- **The presets are a first guess.** They need tuning by ear.

## Later change: an 8-bit style (step 2)

This engine sounded static: each cycle exactly like the last. Step 2 adds an 8-bit engine and makes it the default. This one stays as the `pulse` style, with its presets, Monster truck V8 and Car inline-4. See [step 2](02-chip-engine.md).
