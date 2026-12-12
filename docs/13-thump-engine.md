# Step 13: the thump engine

The 8-bit engine was the most tiring part of the sound, so it's no longer the default. The [research](research/car-sound-in-games.md) said what games do instead. An engine's pitch comes from how fast its firings repeat. Its character comes from everything around that: uneven firing, small cycle-to-cycle variation, pipe resonance, a little grit, and a clear change between on and off throttle. The body sits in the low-mids. The 8-bit engine was the opposite: steady square and triangle tones at a fixed pitch.

The new style, `"style": "thump"`, is [src/audio/thump-worklet.js](../src/audio/thump-worklet.js). Every vehicle now has a thump preset, listed first, so it's the default. The 8-bit and pulse presets stay in the list for comparison.

## How it's built

**One kick per firing.** Each cylinder fires at its crank angle, as before (step 1). A firing is two things added together:

- **A kick:** a sine whose pitch falls from `pitchStart` to `pitchEnd` over `sweep` ms, fading over `decay` ms. It's softly clipped by `shape`, which fills in harmonics.
  - `pitchStart` sets the brightness: the shorter and higher the kick, the higher the harmonics reach.
  - `rpmPitch` and `bite` raise it with rpm and throttle.
- **A body:** a one-sided push that rises in 0.5 ms and fades over `bodyLength` ms, scaled by `body`. A kick swings up and down, so it averages to nothing at the firing rate. The push is what carries the beat itself, the fundamental. A real exhaust pulse is a push of pressure in one direction.
- **A click:** noise on the attack, low-passed at `clickTone`. The diesels have more, for knock.

**Each kick ends before the next firing.** The kick's length is capped at 60% of the gap between firings, its fall at 50%, and the body at 50%. At first they were capped at 2.5× the gap. At driving revs, the kicks then blurred into a steady 250 Hz tone: 93% of the energy sat between 150 and 400 Hz, which is the pitched drone again. With the cap, the pitch comes from the repetition, as in a real engine.

**Life:**
- `jitter` varies each firing's level and pitch by up to that fraction. It also delays the firing by up to that fraction of the gap: the timing wanders, as a real engine's does.
- `lope` adds more of the same near idle, for a lumpy cam.
- `bankDetune` raises the second bank's pitch. With the cross-plane V8's uneven order, that's most of the monster truck's burble.

**Exhaust:** each bank's firings go through a feedback delay as long as the sound's trip up and back the pipe, `2 × length / 343` s. A low-pass in the loop (`damping`) makes each echo duller. `feedback` sets how much it rings. The second bank's pipe can be longer (`bankOffset`).

**Intake and mechanics:** low-passed noise for the intake roar, louder with throttle and rpm, brighter with rpm. Faint ticking bursts for the valve train, about four per turn, at `mechanical.level`.

**Load:**
- **Off throttle:** the kicks drop to `offLoad`, and the roll-off closes to `offTone` of its frequency, so it's quieter and duller.
- **At idle:** the level stays at least `idleLevel` (0.6), since an idling engine still has its throttle slightly open.
- **Burble:** off throttle above 35% of the rev range, a firing may turn into a longer, noisier pop (`burble`).

**Colour, in order:**
1. `grit`, plus `gritLoad` × throttle, drives a tanh saturation (Forza's fix for "too clean and clinical").
2. `presence` adds a band-pass around `presenceTone` (1–1.4 kHz) back in.
3. A two-pole roll-off at `tone`, then a DC block.

Then, as for every style, the master stage (step 12).

## The presets

| Vehicle | Kick (start Hz / length ms) | Body | Pipe | Character |
|---|---|---|---|---|
| Car | 500 / 3.5 | 0.7 | 1.4 m | even four |
| Motorbike | 600 / 3 | 0.6 | 0.9 m | bright twin, 270° crank |
| Tuk-tuk | 650 / 2.5 | 0.6 | 0.6 m | single, rattly, lots of jitter |
| Pickup | 450 / 4 | 0.8 | 1.8 m (+0.2) | V6 |
| Monster truck | 400 / 4.5 | 1 | 1.6 m (+0.4) | lumpy idle, burble, grit |
| Truck, tow truck, 6x6 | 350 / 5 | 1 | 2.2–2.5 m | diesel knock, injector ticking, no burble |
| Tank | 320 / 5 | 1 | 2.8 m (+0.2) | V12 diesel |
| Bulldozer | 300 / 5.5 | 1 | 2.0 m | slowest, heaviest knock |

Volumes are matched so each sits at about RMS 0.13 at half revs on full throttle.

## Measured

Steady states, engine alone:

- **On throttle,** the spectral centre sits between 300 and 650 Hz. The car moves from 288 Hz at idle to 642 Hz near the redline.
- **Below 1 kHz:** 91–99% of the energy.
- **Above 3 kHz:** under 0.3%.

The 8-bit car on throttle was centred at 348–498 Hz, but in square-wave buzz.

Over the 8.5 s test drive, through the whole mix:

| Preset | Below 150 Hz | 150–400 Hz | 400 Hz–1 kHz | 1–2 kHz | Above 2 kHz |
|---|---|---|---|---|---|
| Car, 8-bit | 38% | 36% | 17% | 7.6% | 1.4% |
| Car, thump | 13% | 29% | 49% | 8.6% | 0.8% |
| Monster, 8-bit | 56% | 33% | 8.5% | 1.9% | 0.3% |
| Monster, thump | 14% | 49% | 35% | 2.8% | 0.2% |

The 8-bit engines put most of their energy in a sub-bass hum, plus a buzz. The thump engines put it in the low-mids, which also carry on laptop and phone speakers.

The first try was too dull: everything sat below 300 Hz, because the kicks were long, low sines. Raising the kicks' start pitch, shortening them, and adding the body got it here. (Step 12's "above 3 kHz" figure used a gentle filter that also counted 1–3 kHz. This step measures with an FFT.)

In the playground, all ten vehicles drove with the new presets, with revs, shifts and levels as before (RMS 0.08–0.16).
