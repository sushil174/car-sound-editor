# Step 12: easier on the ears

The sound was sharp: after ten seconds you wanted it to stop. Several things added up to that:

- **Clicks:** every firing started its chug in 1.5 ms, a small click per cylinder, hundreds a second.
- **Fizz:** the 8-bit sample rate (8–11 kHz) added fizzy overtones.
- **High voices:** thin squares, a turbo whistle up at 4.2 kHz, and hiss on top.
- **No overall filter:** nothing rounded off the final mix.

## What changed

**A master stage**, [src/audio/Master.js](../src/audio/Master.js), the last thing before the listener:

- A **low-pass** at `master.tone` (2500 Hz by default) rounds off the top of everything together.
- A **compressor** with `master.squash` from 0 to 1 holds the loud moments down and the quiet ones up. Its threshold runs from −6 to −30 dB and its ratio from 1:1 to 6:1, so no one sound jumps out.
- **Volume:** `master.volume` sets the level, with make-up gain for the squash. At the defaults (squash 0.5, volume 0.5) the mix is as loud as before, just less spiky.

It sits in the editor, in `VehicleSound` (so the games get it) and in the drive render, with sliders under **Master** in each preset.

**Gentler presets** (all twelve):

- **Engine:** the chug's attack is 4 ms now (new slider: Attack), so firings thump instead of click. The 8-bit sample rate is 1.5× higher, the chip tone 20% lower (2800 Hz at most), squares 20% quieter, the triangle 15% louder, and the noise 30% quieter.
- **Turbo:** at most 2600 Hz, and 40% quieter. The supercharger is at most 2000 Hz and 30% quieter. Gear whine is 30% quieter.
- **Tyres and one-shots:** squeal level 0.35. The tyres' tone is at most 3000 Hz, the one-shots' 2600 Hz.

## Measured

Each preset was rendered over the same 8.5 s test drive, before and after:

| Preset | Loudness (RMS) | Peak ÷ RMS | Energy above 3 kHz | Sharpness |
|---|---|---|---|---|
| Car 8-bit | 0.123 → 0.128 | 7.5 → 5.3 | 12.1% → 7.9% | 0.152 → 0.093 |
| Monster truck 8-bit | 0.161 → 0.162 | 6.0 → 4.0 | 4.8% → 2.9% | 0.098 → 0.053 |
| Truck 8-bit | 0.154 → 0.151 | 7.0 → 4.4 | 10.7% → 6.6% | 0.133 → 0.089 |

- **Peak ÷ RMS** is how far the spikes stand out.
- **Sharpness** is the RMS of the sample-to-sample change against the signal's own. It's high for clicks and fizz.

At the same loudness, the spikes are about a third lower, there's a third less treble, and sharpness is down 33–46%.

The compressor's make-up gain at first nearly doubled the loudness (car RMS 0.229), and louder is tiring too. So the default volume came down to 0.5.

## Tuning further

If it's still too bright, lower **Master → Tone** (2000 Hz is noticeably softer). If one-shots still jump out, raise **Squash**. To change one sound without touching the rest, use that sound's own tone slider.
