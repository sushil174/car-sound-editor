# Step 5: the engine view

The middle of the page used to show only the spectrum. Now it shows the engine the sound comes from, drawn in the same pixel style as the sound. Every part of the drawing reads the same values the audio does: the manual sliders, a recording or the live feed, and the preset's sliders. When a sound changes, you can see which part changed it. The spectrum stays underneath as a strip.

## What each part shows

| Part | Follows | How |
|---|---|---|
| Crankshaft and pistons | rpm, the preset's cylinders and firing angles | Each piston rides its crank pin on a connecting rod (a slider-crank). The pins sit where the firing order puts them, so an inline-4's pistons pair up and a V8's look uneven. A V layout comes from the preset's banks: bank 1 is drawn behind, faded. |
| Chamber colour | each cylinder's place in its 720° cycle | Intake blue, compression dark, the power stroke red to orange, exhaust grey. Each cylinder flashes a spark as it fires. |
| Block jolt | chug depth × load | Every firing gives the block a small kick. That's the "vroom" you hear, seen. |
| Throttle valve and air | throttle | The butterfly opens with the pedal, and the air dots move faster. |
| Headers and pipes | `pipe.length`, `pipe.bankOffset` | Longer pipes are drawn longer. On a V8 the second bank's pipe gets its extra length. Chip presets have no pipe, so they get a short fixed one with no length label. |
| Muffler | `muffler.cutoff` (pulse) or `chip.tone` (8-bit) | A lower cutoff means a bigger box. It's labelled "muffler" or "tone" to match the slider it follows. |
| Exhaust puffs | each firing, with load | A puff leaves the pipe each time a cylinder opens its exhaust, so you can count the beat. Puffs grow with throttle. |
| Crackle pop | `crackle`, throttle off above 3500 rpm | A flash at the pipe end, at about the moments the sound crackles. |
| Tach | rpm, the preset's redline | Redline arc, gear, rpm. Flashes on a shift. |
| Driveshaft and wheel | speed | Spins at the road speed. |
| Tyre smoke, grit, ground | squeal, crunch, surface | Smoke for squeal, brown grit for crunch, ground in the surface's colour. |
| Wind streaks | speed | More streaks, moving faster, the quicker you go. |
| Bounce and shake | one-shot events | A landing bounces the drawing by how hard it hit, a bump stop bounces it a little, and an impact or rollover shakes it. |

## The crank is slowed down

At 3000 rpm the real crank turns 50 times a second. Drawn at that speed, the pistons would just blur, or strobe backwards. So the drawing turns at

```
shown revs/s = 0.3 + 3.2 × rpm / redline
```

That's about 0.5 revs/s at idle and 3.5 at the redline. It still rises with rpm, so you see it rev, but every stroke stays visible. The label under the engine says how much it is slowed down (e.g. "crank shown slowed down ×1/29"). Everything tied to the cycle runs on this slowed crank: sparks, colours, puffs, the block jolt. Those therefore match each other, but not the audio beat-for-beat.

## Layout

The drawing is on a 40 × 24 grid of whole pixels, scaled by the biggest whole number that fits the canvas. That keeps it crisp at any window size. The colours are a 16-colour palette, as on old consoles.

## Files

- [src/ui/EngineView.js](../src/ui/EngineView.js): the drawing. `draw(dt, {now, preset})` every frame, `event(e)` for the one-shots.
- [src/main.js](../src/main.js): calls `draw` after the readout, and passes each played one-shot to `event`.

> **Later change (step 8):** the view now also draws a turbo, a supercharger's blower and a gearbox. See [08-turbo-and-whine.md](08-turbo-and-whine.md).
