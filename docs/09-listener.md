# Step 9: where you're listening from

Until now the sound was always heard from inside the vehicle. **Listen from** in the source panel moves the listener:

- **in the car:** as before.
- **chasing, 8 m behind:** a fixed distance, so quieter and a bit duller, with no pitch change.
- **trackside:** standing still while the vehicle drives past.
  - With a recording or live drive, the listener stands 10 m to the side of where the vehicle is when you pick it. **Stand here** moves the spot to wherever the vehicle is now.
  - By hand there are no positions, so a vehicle drives past 10 m away at the speed slider, from 200 m before to 200 m after, over and over.

There's also a **room** for echo: open (none), street (a short slap back), tunnel (long and ringing), or garage (short and dense).

## How it works

One worklet, [listener-worklet.js](../src/audio/listener-worklet.js), sits after the master volume. Everything goes through it: engine, extras, tyres, one-shots. Its only input is the distance to the vehicle, in metres, set every frame.

- **Delay:** sound takes `distance / 343` seconds to arrive, so the worklet reads its input from that far back in a delay line. When the distance shrinks, the delay shrinks, so the recorded sound plays slightly fast and higher. When it grows, the sound plays slow and lower. That is the Doppler effect. It isn't added on top: it falls out of the delay. Sound also arrives late when the vehicle is far away, as it should.
- **Smoothing:** the distance moves smoothly toward each new value over 30 ms. Positions arrive 60 times a second, and a delay that jumped at each one would click. A jump of more than 30 m in one go (a recording looping, a seek, switching vehicle) is taken at once instead. Swept over 30 ms, it would come out as a chirp.
- **Volume:** `4 / distance`, capped at 1. Closer than 4 m, it's the in-car level.
- **Air:** a low-pass at `18000 / (1 + distance / 40)` Hz. Far-off sound loses its top end.
- **Echo:** a feedback delay with a low-pass in the loop, so each repeat gets darker, mixed in by `wet`. The rooms are in [Listener.js](../src/audio/Listener.js).

The readout shows the distance and the pitch you should be hearing: `343 / (343 + rate the distance is growing)`.

## Checks

A 440 Hz tone, passing 10 m away at 30 m/s, rendered offline:

| When | Measured | Physics says |
|---|---|---|
| Approaching (1 s) | 480.0 Hz | 482.2 Hz |
| Leaving (9 s) | 400.0 Hz | 404.6 Hz |
| Closest | volume 0.28 | 4/10 of a 0.707 RMS sine = 0.283 |

The measured pitch is a little below the ideal because the vehicle isn't yet heading straight at the listener: at 1 s it's 120 m off along the road and 10 m to the side. In the page, a Car 8-bit at 100 km/h, 127 m out, read pitch ×1.088. The ideal is ×1.087.

## Not here

The drive export ([step 7](07-export.md)) is still heard from inside the vehicle. A trackside render needs the spot saved with the export, and nothing would use it yet.
