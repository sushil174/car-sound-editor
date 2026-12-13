# Step 4: One-shots

**Goal:** the sounds that happen once, at a moment, in the same 8-bit style:

| Event (from the playground's telemetry) | Sound |
|---|---|
| `landing` | A thud, deeper, louder and longer the harder it lands |
| `bumpStop` | A short knock: the suspension bottoming out |
| `impact` | A hit, by what was hit (its material) and how hard |
| `shift` | A quick metallic click (the engine's dip comes from the rpm) |
| `rollover` | A heavy metal hit |

The playground marks all of these (its step 26), so the editor only has to play them: from a recording as the playhead passes them, or live as they arrive.

**Code:**
- **New:**
  - [src/audio/shots-worklet.js](../src/audio/shots-worklet.js): plays one-shots, up to 10 at once
  - [src/audio/Shots.js](../src/audio/Shots.js): it as an audio node
  - [src/shots.js](../src/shots.js): the default sounds, materials, and events into sounds
- **Changed:**
  - [src/sources.js](../src/sources.js): the events a recording's playhead passes; live events queued
  - [src/main.js](../src/main.js), [index.html](../index.html): the one-shots beside the engine and tyres, test buttons, sliders
  - [presets/](../presets/): every preset gets a `shots` section

## 1. One voice, many recipes

Every one-shot is the same voice: a tone and a noise burst, sliding down in pitch and dying away. A **recipe** sets it:

| | |
|---|---|
| `wave` | `square` (bright) or `triangle` (round, in 16 steps like the engine's rumble) |
| `pitch`, `drop` | Starting pitch (Hz), and the share of it left at the end: 0.3 falls a lot, 0.8 little |
| `length` | ms |
| `noise`, `noisePitch` | Share of noise, and its clock (Hz), which drops with the pitch |
| `metallic` | 1: the short noise loop, which rings like metal |
| `level` | |

The level fades as `(1 − t/length)²` after a 2 ms attack, so nothing clicks at the start or the end.

**Strength** (0 to 1, from the event) shapes it:
- **Louder:** `level × (0.3 + 0.7 × strength)`
- **Longer:** `length × (0.5 + 0.5 × strength)`
- **Lower:** `pitch × (1.1 − 0.2 × strength)`, because a big hit is a deeper one

| Event | Strength |
|---|---|
| `landing` | `speed / 8`: the speed it came down at, m/s; full at 8 m/s |
| `impact` | `closing / 12`: the closing speed, m/s. Below 1.5 m/s, none (nudges) |
| `bumpStop` | 0.6 |
| `shift`, `rollover` | 1, 0.8 |

## 2. Materials

What was hit is a name in the event (`against`). The name gives a material, and each material has its own recipe:

| Material | Hit by | Recipe |
|---|---|---|
| **wood** | crate, box | Square, 320 Hz, halving, 120 ms: a knock |
| **metal** | barrel, every vehicle, trailer, blade | Square, 420 Hz, barely falling, 300 ms, metallic noise: a clang |
| **stone** | rock, wall | Triangle, 200 Hz, 180 ms, more noise: a thud |
| **plastic** | cone | Square, 600 Hz, 70 ms, quiet: a tick |

A name not in the list is metal.

## 3. Bursts merged

The playground reports what happens, step by step, and some of it comes in bursts:
- **A landing** hits all four bump stops within about 80 ms.
- **Ploughing through crates** gives an impact every step for several steps.

Played as they come, these would sound like a machine gun. So a sound of the same kind (bump stop; impact of the same material) within a **window** of the last one is dropped: 80 ms for bump stops, 40 ms for impacts. Landings and shifts are never merged.

## 4. When they play

- **A recording:** each frame, the events between the last playhead and this one play. Looping from the end to the start plays both ends. A jump (seeking with the mouse, or a frame over 0.5 s) plays nothing, so dragging across a crash doesn't fire it.
- **Live:** events are queued as they arrive and played on the next frame.
- **By hand:** the **Test a sound** buttons play each one: landing, bump stop, shift, crate, barrel, rock, cone, a car hit.

The readout's **last** line names the last sound played, with its cause: `hit crate (wood) 18.26 m/s`.

## 5. Measured

**Each sound rendered offline,** the car's preset. Pitch is from zero crossings over the first and last 20 ms, so it's rough, as the noise is counted too.

| Sound | Strength | Length | Peak | Pitch, start → end |
|---|---|---|---|---|
| Landing, 2 m/s | 0.25 | 130 ms | 0.30 | 225 → 175 Hz |
| Landing, 9 m/s | 1 | 227 ms | 0.59 | 150 → 100 Hz |
| Bump stop | 0.6 | 37 ms | 0.17 | |
| Shift | 1 | 19 ms | 0.16 | |
| Crate, 3 m/s | 0.25 | 60 ms | 0.25 | |
| Crate, 12 m/s | 1 | 104 ms | 0.49 | |
| Tank (metal), 14 m/s | 1 | 262 ms | 0.56 | 375 → 300 Hz |
| Rock, 8 m/s | 0.67 | 127 ms | 0.45 | |
| Cone, 8 m/s | 0.67 | 46 ms | 0.22 | |

What the table shows:
- **A harder landing is deeper, louder and longer.**
- **A harder crate hit is louder and longer.**
- **Metal rings longest;** plastic is the shortest and quietest.
- **No NaN values.**

**Merging:** four bump stops at 0, 20, 50 and 100 ms play as 2 sounds: the first, then the one at 100 ms, past the 80 ms window.

**The playground's test drive** (from its step 26: full throttle, a jump, into the tank), played in the editor. It fired 13 sounds, in order:

```
hit crate (wood) 2.29 m/s | hit crate (wood) 1.57 m/s | landing 6.9 m/s | bump stop | bump stop | shift 1 → 2 |
hit crate (wood) 18.26 m/s | hit crate (wood) 16.31 m/s | hit tank (metal) 14.6 m/s | hit crate (wood) 13.96 m/s |
shift 2 → 1 | hit crate (wood) 6.17 m/s | bump stop
```

The recording has 18 impacts. Merging made them 8 sounds, and the four bump stops on landing became 2.

## Things to try

1. **The test buttons,** one by one, then **Landing** with Pitch 60 and Length 600: a monster truck's slam.
2. **Metal's level 0:** crash into the tank and hear only the crates.
3. **A recording on loop with a crash in it,** tuning the hit sounds while it repeats.
4. **Live: the monster truck off the big jump,** and into the rocks in the off-road park.

## Limits

- **Five events** have sounds. Others in the telemetry (`takeoff`, `righted`) have none yet.
- **The material is from the name only,** not where or how something was hit: a scrape along a wall is a series of hits.
- **No splashes:** driving into water has no event of its own yet.
- **Mono**, like the rest.

> **Later change (step 7):** a shot can carry `at` (seconds, in the audio context's time). The worklet holds it until then. Offline drive renders use this to schedule every event up front; see [07-export.md](07-export.md).

> **Later change (after step 11): vehicle crashes.** A hit on another vehicle used the `metal` recipe, which rang like a saucepan, not a crash. Now `impact.vehicle` is a list of three recipes played together as layers: a low triangle **thud** for the weight, a noisy **crunch** for the bodywork, and a short high metallic **debris** tinkle. Heavy vehicles' thuds are lower and longer (75 Hz, 320 ms) than light ones' (110 Hz, 250 ms). Any recipe can now be a list, and each layer gets its own sliders (e.g. "Sound: hit vehicle, crunch").
>
> Whether it was a vehicle comes from the impact's new `vehicle` flag (playground step 27), or for older recordings from the vehicle's name. Vehicles pushed together hit again every few steps, so vehicle hits merge over 0.25 s instead of 0.04 s: one crash, not a rattle.

> **Later change: how hard you hit matters more.** Every crash sounded alike, for three reasons. Strength reached its top at 12 m/s, so almost any crash between vehicles was "full". Across the whole range, the volume only went from 0.3 to 1 and the pitch moved by 20%. And a hard hit arriving inside a merge window after a soft one was dropped.
>
> Now:
> - **The curve:** with strength *s* from 0 to 1, a shot's volume is `0.12 + 0.88·s²` of its level, about 18 dB from softest to hardest. Its length is `0.4 + 0.8·s` of its length, its pitch `1.25 − 0.45·s` of its pitch (harder is deeper), and its noise share `0.7 + 0.6·s` of its noise (harder is crunchier). This applies to every one-shot. Soft landings and bump stops (fixed at strength 0.6) are quieter than before.
> - **Vehicle crashes reach full strength at 25 m/s.** Props still reach it at 12 m/s.
> - **Layers can need a strength (`from`).** Such a layer is silent below `from` and grows from nothing above it. The vehicle crash has debris from 0.3, and a fourth layer, a deep **boom**, from 0.6. So a bump is just a thud and crunch, a real hit adds the debris, and a big crash adds the boom. Each layer has a "Plays above strength" slider.
> - **Merging:** a hit at least 1.5× harder than the one it would merge into plays anyway.
>
> Measured with Car 8-bit:
>
> | Closing speed | Strength | Peak | Lasts |
> |---|---|---|---|
> | 3 m/s | 0.12 | 0.12 | 68 ms |
> | 8 m/s | 0.32 | 0.20 | 103 ms |
> | 15 m/s | 0.60 | 0.43 | 157 ms |
> | 25 m/s | 1.00 | 0.91 | 386 ms |
>
> The test buttons now have a car bump (4 m/s), hit (12 m/s) and crash (25 m/s).

> **Later change: props by what they are.** Each prop sound was one plain beep: the cone a 600 Hz square, the barrel the ringing "saucepan" metal sound. Now each material is a pair of layers, modelled on the thing itself:
>
> | Material | Props | Layers |
> |---|---|---|
> | plastic | cone (4 kg) | a short hollow **tok**; above strength 0.3, a noisy **skitter** as it's knocked away. Full strength at 8 m/s. |
> | metal | barrel (a 60 kg steel drum), anything unknown | a quick metallic **clank**, then a low hollow **drum** ringing at 150 Hz |
> | wood | crate, box | a **knock**; above 0.5, a **splinter** of noise |
> | stone | rock, wall | a deep **thud**; above 0.3, **grit**. Full strength at 10 m/s. |
>
> At 3 m/s and 10 m/s with Car 8-bit, the cone lasts 18 and 124 ms, the barrel 97 and 250 ms, the crate 24 and 85 ms, and the rock 49 and 156 ms. A rollover now uses the vehicle crash at strength 0.6, instead of the metal sound.

## Later change: junk cars

The playground's new `wreck` prop (a junk car, crushed flat by the monster truck's wheels) is in `MATERIALS` as `vehicle`, so hitting or crushing one sounds like a car crash, not a barrel. The crush itself sends one hard hit, the step the car starts going flat.
