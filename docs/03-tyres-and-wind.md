# Step 3: Tyres and wind

**Goal:** the sounds of the tyres on the ground, and the air, in the same 8-bit style as the engine:
- **Squeal** when the tyres slide, the wheels spin or the brakes lock.
- **Rolling,** a noise whose pitch rises with speed, different on each surface.
- **Crunch** on loose ground: grit thrown up by the tyres.
- **Wind,** rising with speed.

All of it comes from telemetry the playground already sends: speed, each wheel's surface, slip and whether it's sliding, wheelspin, locked wheels, and which wheels touch the ground.

**Code:**
- **New:**
  - [src/audio/road-worklet.js](../src/audio/road-worklet.js): the four voices
  - [src/audio/Road.js](../src/audio/Road.js): it as an audio node
  - [src/road.js](../src/road.js): turns a telemetry frame into the worklet's inputs, and the default tyre settings
- **Changed:**
  - [src/main.js](../src/main.js): the road node beside the engine; tyre sliders; speed, sliding and surface by hand
  - [src/ui/Timeline.js](../src/ui/Timeline.js): squeal shown in yellow
  - [presets/](../presets/): every preset gets a `road` section

## 1. From a frame to the sound

`roadState(frame)` works out six numbers, 60 times a second:

| | From | |
|---|---|---|
| **speed** | `frame.speed` | m/s |
| **contact** | Wheels touching / all wheels | 0 in the air: rolling and crunch go quiet |
| **slide** | The most a touching wheel slides: `|slip| / slipFull` (0.2 rad), wheelspin (0.8 × throttle), locked wheels | 0 to 1. None below 1 m/s, except wheelspin |
| **squeal** | slide × the surface's squeal | Asphalt squeals, dirt barely, mud not at all |
| **roll, rollPitch** | The surfaces under the touching wheels, averaged | |
| **crunch** | The surface's crunch, plus sliding on loose ground | A slide on dirt crunches instead of squealing |

**Each surface** has four numbers: how loud it rolls, at what pitch, how much it crunches, and how much a slide on it squeals.

| Surface | Rolling | Pitch | Crunch | Squeal |
|---|---|---|---|---|
| asphalt | 0.5 | 1 | 0 | 1 |
| dirt | 0.8 | 0.6 | 0.5 | 0.15 |
| grass | 0.5 | 0.4 | 0.2 | 0.05 |
| sand | 0.8 | 0.3 | 0.3 | 0 |
| mud | 1 | 0.2 | 0.15 | 0 |
| bog | 1 | 0.15 | 0.1 | 0 |
| ice | 0.15 | 1.5 | 0 | 0.3 |
| rock | 0.9 | 0.8 | 0.6 | 0.5 |
| scree | 0.9 | 0.7 | 1 | 0.1 |
| water | 1 | 0.25 | 0.4 | 0 |

So mud is a low, loud squish, ice a faint high hiss, scree all crunch. The table is in each preset's `road.surfaces`; edit it there.

## 2. The voices

| Voice | Made of | Changes with |
|---|---|---|
| **Squeal** | A square wave at 25% duty, at `pitch` (car 1400 Hz, monster truck 900 Hz: bigger tyres), warbling: a new random pitch target 25 times a second, glided to | Level with squeal; pitch up to 20% higher at full squeal |
| **Rolling** | A shift-register noise, like the engine's, clocked faster with speed and the surface's pitch | Level with speed (full by 30 m/s), the surface and contact |
| **Crunch** | Short noise grains, 3 ms each, at random times | Rate with speed and the surface's crunch |
| **Wind** | Noise through a low-pass that opens with speed | Level with speed² (full at 40 m/s) |

All four are mixed, softened by a **Tone** low-pass (5000 Hz), and added to the engine.

## 3. Measured

**Offline,** the car's preset, one surface under every wheel:

| Case | Squeal | Crunch | Level (RMS) |
|---|---|---|---|
| Stopped, asphalt | 0 | 0 | 0 (silent) |
| 50 km/h, asphalt | 0 | 0 | 0.045 |
| 120 km/h, asphalt | 0 | 0 | 0.096 |
| 50 km/h, asphalt, sliding | 1 | 0 | 0.198 |
| 50 km/h, dirt | 0 | 0.5 | 0.159 |
| 50 km/h, dirt, sliding | 0.15 | 0.93 | 0.164 |
| 50 km/h, mud | 0 | 0.15 | 0.199 |
| 50 km/h, ice, sliding | 0.3 | 0 | 0.053 |

There were no NaN values. Two fixes came from this table:
- **Rolling was full by 43 km/h,** so 120 km/h sounded the same as 50. It now grows until 110 km/h (30 m/s).
- **A slide on ice crunched:** every slide added crunch. Now only surfaces that crunch turn a slide into it.

**A real drive,** recorded in the playground: the car on the ring road's top straight at 63 km/h, then the handbrake and full right lock.

| Time | Speed | Surface | Wheels sliding | Squeal | Crunch |
|---|---|---|---|---|---|
| 2.9 s | 60 km/h | asphalt | none | 0 | 0 |
| 3.2 s | 63 km/h | asphalt | the rear two | 0.22 | 0 |
| 3.5 s | 63 km/h | asphalt | all four | 1 | 0 |
| 4.2 s | 46 km/h | grass and asphalt | all four | 0.53 | 0.34 |
| 5 s | 13 km/h | grass | all four | 0.05 | 0.68 |

That's what a handbrake turn does:
- **The rear lets go first,** and the squeal builds.
- **Then the car spins,** all four tyres sliding at full squeal.
- **It slides off onto the grass,** where the squeal fades into crunch.

The same drive, sliding off onto dirt instead, crunched (0.84) with only a little squeal (0.12).

## 4. In the page

- **By hand:** besides rpm and throttle, there's **Speed**, **Sliding** and a **surface** list.
- **The readout** shows the surface under the first touching wheel ("in the air" when none) and the squeal.
- **The timeline** shows squeal in yellow under the rpm, so slides are easy to find in a recording.
- **Sliders** under the engine's: squeal, rolling and crunch, wind, and the tyres' own Tone and Volume.

## Things to try

1. **By hand: 60 km/h, Sliding 1, asphalt.** Then switch the surface through the list: hear each one.
2. **Squeal pitch 600:** a truck's groan. **2500:** a little go-kart.
3. **Warble 0:** a pure beep. **0.3:** a wild screech.
4. **Full squeal at slip 0.05:** it squeals at the slightest slip, like an old arcade racer.
5. **Live, the car on the ice:** hiss, and a thin squeal when it slides.
6. **Live, the monster truck through the bog and the scree.**

## Limits

- **One tyre sound for the whole vehicle.** The wheels are averaged, not heard one by one or from left and right.
- **Slip per axle,** as the playground measures it.
- **The tank's and bulldozer's tracks** have no slip, so they don't squeal. Their own clatter is a later step.
- **No splashes or thumps yet.** Landings, hits and water splashes are one-shots, the next step.

> **Later change (after step 11): squeal as hiss, not a tone.** The squeal was a thin square wave whose pitch wandered randomly 25 times a second and rose as the slide grew. That sounded like a small animal screaming. Measured, it was 97% pure tone, wandering between 1633 and 1764 Hz.
>
> Now it's mostly noise, the "shhh" of rubber scrubbing:
> - The noise is clocked at 5× `pitch`, with the rumble below half of `pitch` taken out.
> - A little steady square at `pitch` sits under it. `tone` sets the share: 0.15 by default, 0 for all hiss, 1 for the old tone (without the wandering).
> - The pitch no longer moves at all. `warble` is now **judder**: the volume dips by that much, `warbleRate` times a second, like a tyre catching and letting go. The heavy vehicles judder slower (22 Hz) than the light ones (28 Hz).
>
> The same slide now measures 21% tonal, with no steady pitch, at about the same loudness.
