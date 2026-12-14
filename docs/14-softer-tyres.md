# Step 14: softer tyres

The engines were easy on the ears, but a slide on asphalt was sharp, and in the playground the tyres slide in nearly every hard turn. Rolling wasn't the problem: a slide was.

## Measured

The road worklet was rendered in Node for 1.5 s at a time. The table compares a car slide at 15 m/s with rolling on asphalt at 30 m/s (car preset):

| | Energy above 2 kHz | Centre of the sound | Sharpness |
|---|---|---|---|
| Rolling on asphalt | 2.2% | 490 Hz | 0.091 |
| Slide on asphalt | 24.4% | 1387 Hz | 0.227 |

Sharpness is measured as in step 12. The slide had a noise band reaching far above its pitch, and its chatter was a square wave: 28 hard on/off steps a second, each a click.

## What changed

[src/audio/road-worklet.js](../src/audio/road-worklet.js), the squeal voice:

- **Low-pass on the rubber noise** at 1.5 × its pitch, so it's a band around the pitch instead of everything above it.
- **Smooth chatter:** the stick-and-slip dip follows a sine instead of switching.
- **The tone part is a triangle**, not a square (only used when `squeal.tone` is above 0).
- **It eases in:** loudness follows slide² instead of slide. A small slip in an ordinary turn is barely heard, and a real slide is still full.

Every preset (and `DEFAULT_ROAD`):

- **Squeal pitch** × 0.6: 1400 → 840 Hz for the cars, 900 → 540 Hz for the trucks.
- **Squeal level** 0.35 → 0.28.
- **Tyres' tone** at most 2200 Hz (was 3000).

## After

| Preset | Slide: above 2 kHz | Centre | Sharpness | Loudness (RMS) |
|---|---|---|---|---|
| Car | 24.4% → 2.3% | 1387 → 694 Hz | 0.227 → 0.112 | 0.101 → 0.088 |
| Monster truck | 11.4% → 0.3% | 1026 → 480 Hz | 0.172 → 0.079 | 0.122 → 0.101 |

A slide is now about as smooth as rolling, and a little quieter. Rolling and dirt changed very little, and only got softer: car rolling at 30 m/s is 1.2% above 2 kHz.
