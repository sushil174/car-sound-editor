# Step 11: a sound for every vehicle

The playground has ten vehicles, but only the car and the monster truck had presets. The rest borrowed one. Now each has its own 8-bit preset.

## A gearbox for the sound

Only the car and the monster truck have a gearbox in the physics ([playground step 25](https://github.com/sushil174/car-playground/blob/main/docs/25-gearbox-and-rpm.md)). For the others, the telemetry has no rpm, and an engine at idle whatever you do sounds dead. Rather than give every vehicle a real gearbox, which would change how they drive, the sound has its own: [src/gearbox.js](../src/gearbox.js). It runs only when a frame has no `rpm`.

- **Gear bands:** each gear reaches the redline at `topSpeed × (gear / gears)^0.7`. Low gears are short and high gears long, like a real box.
- **Shifting:** up at 90% of the gear's band under throttle, or 97% coasting. Down when the speed falls below 55% of the gear below.
- **Shift effects:** each shift sets `shifting` for `shiftTime`, which cuts the throttle the turbo hears, and plays the shift click. The click goes through the editor's one-shots, the drive export and `VehicleSound` alike.
- **Pulling away:** in first or reverse, the revs rise with throttle to 35% of the range before the speed catches up (a slipping clutch). Wheelspin adds up to 40% more.
- **Smoothing:** the rpm follows its target over 0.12 s, so shifts sweep rather than jump.
- **Reverse:** rolling backward with no throttle.

Each preset sets `soundGears: { gears, topSpeed, shiftTime }`, with sliders under **Sound gearbox**. `topSpeed` is the speed you actually reach while driving. The physics' own limit is often far higher: about 270 km/h for the 6x6. With that, first gear would run to 77 km/h, and the revs would hardly move.

## The presets

| Vehicle | Engine | Character | Sound gearbox | Extras |
|---|---|---|---|---|
| Motorbike | parallel twin, 270° crank | thin square, high revs (10,500) | 6 gears, 55 m/s, quick shifts | light gear whine |
| Tuk-tuk | single cylinder | 12.5% duty, metallic noise, lots of wobble: a buzzy two-stroke | 4 gears, 19 m/s | – |
| Pickup | V6 | rounder than the car, uneven accents | 5 gears, 40 m/s | gear whine |
| Truck | inline-6 diesel, 2600 rpm | heavy chug, noisy, low sample rate, no crackle | 8 gears, 37 m/s, slow shifts | turbo with a fluttering blow-off |
| Tow truck | inline-6 diesel | a little brighter than the truck | 8 gears, 40 m/s | turbo |
| 6x6 | V8 diesel | low and round | 6 gears, 40 m/s | turbo, strong gear whine (all those axles) |
| Tank | V12 diesel | deep, 12 even beats | 4 gears, 16 m/s | soft turbo, loud whine (the tracks' drive) |
| Bulldozer | inline-6 diesel, 2100 rpm | heaviest chug | 3 gears, 3 m/s | turbo, loud low whine |

The light vehicles start from the car's tyres and one-shots, the heavy ones from the monster truck's (deeper landings).

## Checks

Each vehicle was driven in the playground for 3 s at full throttle, with the sound measured at its output:

- **Revs:** rpm rose with speed on every vehicle. The tank went through gears 1 → 2 → 3, the tow truck shifted at 35 km/h, and the bulldozer used all 3 gears below 11 km/h.
- **Volume:** every vehicle came out between RMS 0.06 and 0.13. The motorbike and tuk-tuk were half that at first, so their volume was doubled.

The engine view also draws these engines: a single cylinder, a twin, and two banks of six.

## Big rig

The playground added a Big rig, a 6×6 truck with no trailer. Its preset, `presets/bigrig.json`, starts as a copy of the Truck's: the same soft diesel thump, with the turbo off. Tune it in the editor like the others.

## Twelve more monster trucks

The playground's steps 33 to 37 added twelve more, each with a preset to start from (step 37 took the tricycle and its preset out again). The rocket's jet has no sound of its own yet: its preset is the monster truck's engine.

| Preset | A copy of |
|---|---|
| Mini (`mini.json`), Dune racer (`dune.json`) | Car |
| Muscle car (`muscle.json`), Shark (`shark.json`), Rocket (`rocket.json`), Roller (`roller.json`), Track car (`tracker.json`), Quad track (`quadtrack.json`) | Monster truck |
| School bus (`bus.json`), Centipede (`centipede.json`), Locomotive (`locomotive.json`) | Big rig |
| Tractor (`tractor.json`) | Big rig, with idle 700 and redline 2500 rpm to match its engine |

They sound like what they were copied from until they're tuned.

## Not yet

Tracks clatter and rattle, and there's no sound for that yet: the tank and bulldozer only get gear whine.
