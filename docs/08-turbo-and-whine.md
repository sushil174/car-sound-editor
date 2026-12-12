# Step 8: turbo and whine

Three extra voices that make an engine sound mechanical. They live in their own worklet, [extras-worklet.js](../src/audio/extras-worklet.js), next to the engine. Each one works with either engine style, and each is off at level 0. A preset without these sections gets them switched off ([src/extras.js](../src/extras.js)).

| Voice | Follows | Sound |
|---|---|---|
| Turbo whistle | boost | A 16-step triangle wave, rising from `minPitch` to `pitch` as boost builds, with a slight wobble. Its volume goes with boost², so it only really appears near full boost. |
| Blow-off | lifting off with boost | A "pssh": the noise voice falling from 9 kHz to 3 kHz over `blowOffLength`, scaled by the boost it dumps. `flutter` chops it into a "stu-tu-tu" instead. |
| Supercharger | rpm | A thin square (12.5% duty) whose pitch is `pitch` at the redline. Belt-driven, so it follows the engine instantly, with no lag. Louder with throttle. |
| Gear whine | road speed | A triangle wave at `pitch` at 100 km/h. Louder with throttle, and `reverse`× louder in reverse, where straight-cut gears whine the most. |

Volumes move in 16 steps, like the chip engine's.

## Boost

Boost is a number from 0 to 1. Its target is `throttle × (rpm − boostRpm) / (75% of redline − boostRpm)`, clamped to 0..1. Below `boostRpm` there's no boost.

Boost rises toward the target over `spool` seconds. That's turbo lag: floor it at low rpm and the whistle comes in late. It falls over 0.4 s.

The blow-off arms once throttle has passed 60% with boost above 35%. It fires when throttle drops below 20%. Firing dumps the boost in 0.05 s.

During a shift the telemetry's throttle is still down, but the gearbox cuts power. So the extras hear the throttle as closed while `shifting` is set, and a fast upshift gets its blow-off.

Every 1024 samples (about 43 times a second), the worklet posts `boost` and whether it's blowing off back to the page. The engine view draws from that.

## The presets

| Preset | Turbo | Supercharger | Gear whine |
|---|---|---|---|
| Car 8-bit | 0.3, 900 → 4200 Hz, spool 0.9 s | – | 0.15 at 900 Hz |
| Car inline-4 | 0.2 | – | 0.1 |
| Monster truck 8-bit | – | 0.25 at 2600 Hz | 0.2 at 500 Hz |
| Monster truck V8 | – | 0.15 | 0.15 |

The manual source has a new **Reverse** switch for trying the reverse whine.

## In the engine view

- **Turbo:** sits on the exhaust and feeds the air box. Its compressor wheel spins with boost and goes orange near full boost. It vents white puffs on a blow-off, and the bar at the top shows boost.
- **Blower:** two rotors under the air box, on a belt from the crank.
- **Gearbox:** between the engine and the driveshaft. Its gears spin with road speed (backwards in reverse), and their teeth glow yellow with the whine.

## Checks

These were measured offline from Car 8-bit with the voices on their own:

- **Turbo at 5500 rpm, full throttle:** pitch went 1440 → 2540 → 3145 → 3600 → 3950 Hz at 0.2, 0.6, 1.0, 1.5 and 2.3 s. That's the lag, then nearly full boost.
- **Blow-off:** lifting at 2.5 s gave a burst of RMS 0.10, and its noise fell from about 2200 to 500 crossings a second as it faded out by 2.8 s.
- **Gear whine:** 900 Hz at 100 km/h and 450 Hz at 50 km/h, exactly as set.

The first version was filtered by the chip's tone (3500 Hz), which muffled a 4 kHz whistle to almost nothing. The extras now have their own filter at 9 kHz.

> **Later change: the whistles are off.** The turbo whistle, supercharger whine and gear whine were tones sitting above the engine, and they were the whistling you kept hearing. All twelve presets now have them at level 0, and so do the defaults. The blow-off "pssh" stays on the presets that had a turbo (car, truck, tow truck, 6x6, tank, bulldozer). It now works without the whistle: boost is tracked whenever `level` or `blowOff` is above 0, and the engine view's turbo shows in that case too.
>
> The tyre squeal's `tone` is 0 as well, so a slide is all hiss ([step 3's later change](03-tyres-and-wind.md)).
>
> Measured at 80% of the redline, full throttle and 90 km/h, the extras are silent (RMS 0.000). On lifting, the car and truck give their pssh (RMS 0.07), and the monster truck stays silent. The voices and sliders are still there, to bring any of it back.
