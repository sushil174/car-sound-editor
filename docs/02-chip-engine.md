# Step 2: An 8-bit engine

**Why:** step 1's engine sounded static, not like an engine. And the games are pixel art, so a sound in the style of an old game console fits them better than a realistic one. This step adds a second way to make an engine, **chip**, built like the sound chip of an 8-bit console. It becomes the default for both vehicles.

Step 1's engine stays as the **pulse** style, with its presets, for comparing.

**Code:**
- **New:**
  - [src/audio/chip-worklet.js](../src/audio/chip-worklet.js): the 8-bit engine
  - [presets/monster-chip.json](../presets/monster-chip.json), [car-chip.json](../presets/car-chip.json)
- **Changed:**
  - [src/audio/Engine.js](../src/audio/Engine.js): picks the worklet by the preset's `style`
  - [src/main.js](../src/main.js): the chip sliders; switching between styles rebuilds the engine
  - [presets/](../presets/): step 1's presets get `"style": "pulse"`, and the chip ones come first, so a vehicle picks its chip preset

## 1. Why step 1 sounded static

**Every engine cycle was the same.** The crank turned at exactly the rpm, each cylinder had its fixed strength, and only a little jitter varied it. Measured (section 3), the inline-4's pitch moved 0.00% from one moment to the next. A real engine never holds that still: combustion varies, the crank speeds up and slows within each cycle, and the exhaust is turbulent. The ear hears perfect repetition as a machine loop.

The 8-bit style fixes this the way old games did: not by being realistic, but by keeping the pitch moving.

## 2. The voices

An 8-bit console had a few simple voices: two square waves, a triangle and a noise generator. The chip engine uses one of each.

| Voice | What it is | In the engine |
|---|---|---|
| **Square** | A pulse wave, on or off | The main tone. Its pitch follows the firing rate: `rpm / 120 × cylinders × pitch` |
| **Triangle** | A ramp up and down, in 16 steps | The rumble, an octave below the tone (`triangleOctave` 0.5) |
| **Noise** | A 15-bit shift register, clocked at a multiple of the tone | The exhaust hiss and, off the throttle, crackle pops |

**Duty** is how much of each cycle the square is on: 12.5%, 25% or 50%, as on the real chips. 50% is round and hollow, 12.5% thin and buzzy. It changes with the throttle (`dutyLoad`), so flooring it sounds harsher.

**Metallic noise:** the shift register taps a different bit, so the noise repeats every 93 steps and sounds pitched and metallic.

## 3. What keeps it moving

| | What | Values (V8, car) |
|---|---|---|
| **Chug** | A beat on each firing: the volume jumps and falls back over `chugDecay` ms | Depth 0.6, 0.3 |
| **Accent** | Each firing's beat has its own strength. The V8's are uneven, `1, .5, .8, 1, .55, .9, 1, .6`, so it burbles; the car's nearly even | |
| **Wobble** | The pitch drifts at random, a new target every 30 ms, glided to. More under throttle | ±2%, ±1.5% |
| **Vibrato** | A steady wave in the pitch | 0.6% at 7 Hz, 0.5% at 8 Hz |
| **Snap to notes** | Off by default. On, the pitch jumps from note to note, as in many old racing games | |

**And the chip's limits, on purpose:**
- **4-bit volumes:** each voice's level is rounded to 16 steps.
- **Bits:** the mixed output rounded to 2^bits levels (V8 6, car 5).
- **Sample rate:** the output held for several samples (V8 11 kHz, car 16 kHz). That's the gritty, aliased edge.

## 4. Measured

Rendered offline, 1.5 s analysed in 46 ms windows:
- **Tone:** what the pitch should be from the rpm.
- **Pitch found:** by autocorrelation in each window.
- **Pitch moves:** how much the pitch varies from window to window.
- **Loudness moves:** the same for the loudness.

| Preset | rpm, throttle | Tone | Pitch found | Pitch moves | Loudness moves | Level (RMS) |
|---|---|---|---|---|---|---|
| Monster truck 8-bit | 3000, full | 150 Hz | 150.2 Hz | 0.89% | 4.5% | 0.171 |
| Monster truck 8-bit | 6000, full | 300 Hz | 299.8 Hz | 1.15% | 3.1% | 0.189 |
| Car 8-bit | 3000, full | 200 Hz | 200.2 Hz | 0.78% | 2.9% | 0.129 |
| Car 8-bit | 6000, full | 400 Hz | 400.7 Hz | 0.60% | 2.2% | 0.137 |
| Car inline-4 (step 1) | 3000, full | 100 Hz | 100.0 Hz | **0.00%** | 3.5% | 0.094 |
| Car inline-4 (step 1) | 6000, full | 200 Hz | 200.0 Hz | 0.23% | 1.2% | 0.144 |

What the table shows:
- **The pitch follows the rpm** to within half a percent.
- **It moves:** about 1% from moment to moment under load, where step 1's inline-4 didn't move at all.
- **It's louder at the same volume setting** than step 1's engines: square waves carry more energy than short pulses.
- **No errors:** no NaN values, and peaks stay under 0.6.

(Off the throttle and at idle, the rumble an octave below is stronger than the tone, so the pitch search finds that instead. The numbers there measure the method, not the engine, and are left out.)

**In the page:** switching presets between the two styles rebuilds the engine without a gap. The sliders change to the style's own, and sound keeps playing. Checked in a browser for all four presets.

## 5. Fix: crackling between the vrooms

The engine had a crackle and a crisp edge between the "vroom"s. Four causes, all fixed:

| Cause | Fix |
|---|---|
| **The chug faded in 4-bit steps.** Each firing's beat dropped to zero in 16 steps, each one a small click. Several hundred a second sounds like crackling | Only the fixed levels are rounded to 16 steps now. The chug envelope multiplies them smoothly |
| **The chug started instantly,** a click on every firing | It rises over 1.5 ms |
| **Crackle pops** came easily, off the throttle above 2500 rpm | Only above 3500 rpm, half as often, and lower in the presets (V8 0.6 → 0.3, car 0.15 → 0.1) |
| **A crisp, aliased top end,** from the lowered sample rate and the noise | A new **Tone** filter after the chip (two one-pole low-passes: V8 3000 Hz, car 3500 Hz). Less noise in the presets (V8 0.25 → 0.12, car 0.15 → 0.08) |

**Hiss** (the energy at 4–12 kHz, against 50–800 Hz) before and after:

| | Before | After |
|---|---|---|
| Monster truck, 800 rpm idle | 0.020 | 0.007 |
| Monster truck, 2500 rpm, half throttle | 0.030 | 0.005 |
| Monster truck, 4500 rpm, full throttle | 0.082 | 0.024 |
| Car, 2500 rpm, half throttle | 0.052 | 0.009 |
| Car, 5000 rpm, off throttle | 0.081 | 0.049 |

The loudness stayed about the same. To bring the grit back, raise **Tone** (16000 is no filter) and **Noise**.


1. **The monster truck by hand at 800 rpm,** then Chug depth 0: the burble goes and it hums.
2. **Wobble 0 and Vibrato depth 0:** back to a static tone. Then Wobble 0.06: a struggling engine.
3. **Snap to notes 1** and rev it slowly: it climbs a scale.
4. **Duty change with throttle 0:** flooring it only makes it louder, no harsher.
5. **Bits 3, Sample rate 4000 and Tone 16000:** very crunchy. **Bits 12 and 44100:** clean, like a synthesizer.
6. **Metallic 1:** a different engine entirely, a buzzy little two-stroke.
7. **A recording on loop, switching between Monster truck 8-bit and Monster truck V8:** the same drive in both styles.

## Limits

- **Still only the engine.** Tyres, squeal, wind and the one-shots come next, in the same 8-bit style.
- **The presets are a first guess,** to tune by ear.
- **Mono,** and no export yet.

> **Later change (step 13):** the 8-bit style is no longer the default: it was the most tiring part of the sound. The thump engine ([13-thump-engine.md](13-thump-engine.md)) replaces it for every vehicle. The 8-bit presets stay in the list.
