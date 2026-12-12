# Research: what makes car sound in games good to listen to

*Written 2026-12-12, after dropping the 8-bit style: it was the most tiring part. This collects what racing games do and why, to decide how to rebuild the engine.*

## 1. How games build engine sound

Almost every racing game starts from **recordings of a real car**, played back by the simulated rpm and load. There are two ways.

**Crossfaded loops** (most common, e.g. Project CARS: "well over one hundred" files per car):

- **The loops:** an idle loop plus full-throttle loops every 500 rpm, or every 250 rpm low down. For a 5500 rpm car, that's about 13 loops per microphone position.
- **Blending:** neighbouring loops crossfade over half their spacing: 250 rpm wide for 500-rpm loops, 125 rpm wide for 250-rpm ones.
- **Pitch:** a loop is pitch-shifted at most about 500 rpm from where it was recorded. Further than that, it sounds stretched and synthetic.
- **Load:** on-load (accelerating) and off-load (decelerating) recordings are separate, and crossfade by throttle.

**Granular** (Codemasters F1, Split/Second's TONIC, Crankcase REV, Forza from 6 on with loops):

- **The recordings:** about 10-second sweeps from low to high rpm, both on-load and off-load.
- **The grains:** sliced into grains of one engine cycle each, every grain tagged with its rpm.
- **Playback:** grains play back in order to follow the rpm. To speed up, cycles are skipped; to slow down, they're repeated. So the pitch comes from the recording itself, not from resampling.
- **Seams:** small random rpm variation hides the joins.
- **Verdict:** a 2021 thesis found granular the most realistic of the methods it tested (af Malmborg; not read in full here). Designers also say its in-between sounds can turn "pretty synthetic", and they use filters to hide that.

**Layers, from separate microphones:**

- **Exhaust:** the main character, and almost all you hear from behind the car.
- **Engine bay:** mechanical detail.
- **Intake:** a roar that rises with throttle.
- **Interior:** recorded, or made from the others with a cabin impulse response.

All the layers are cut from the same moments, so they share one pitch curve.

**Throttle matters as much as rpm.** The same rpm sounds different on and off throttle. With only on-load recordings, designers fake off-load:

- drop the intake layer;
- lower the engine layer a few dB;
- cut the exhaust around 2 kHz and 10 kHz.

Lift-off also brings burble and crackle. Forza drives its sound from hundreds of physics values: throttle, load, boost, gear, deceleration.

## 2. What makes it good

- **Character lives around the fundamental, not in it:**
  - uneven firing between cylinders and banks;
  - per-cycle jitter of ±1–3% in timing, pitch and level, strongest at idle;
  - accessory noises: alternator, injectors, timing chain.

  One procedural synth's notes put it this way: "A clean synth sounds like a drum machine; real engines are recognised by everything around the fundamental."
- **A little dirt:** Forza 4 players called the engines "too clean and clinical". The fix was distortion on the engine bus, more for more powerful cars.
- **Low and mid frequencies carry it.** The firing pulses live roughly between 30 and 800 Hz. A peaking boost between 800 Hz and 2.5 kHz gives presence. Brightness above that is used sparingly.
- **Load you can hear:** fuller and grittier on throttle, thinner and quieter, with crackle, off throttle.
- **Feedback first:** Forza borrowed a Skywalker Sound idea: focus the mix on what the player needs at that moment. The engine must stay audible for shifting. Tyre squeal is exaggerated so you can hear grip.
- **Perspective:**
  - Behind the car is mostly exhaust; from the bonnet you also get intake and engine.
  - A helmet camera gets comb and low-pass filtering.
  - Tunnels and nearby cars get reverb.

## 3. Why it gets tiring, and what avoids it

- **Racing is the genre most at risk.** One article says "the droning audio of a car even in real life can tire out a driver". Dirt 3 and F1 2010–11 were called tiring on headphones. Need for Speed: The Run was praised for staying dynamic.
- **Constant loudness tires:** a steady level for more than 30–40 minutes causes fatigue. Keep quiet parts so the loud ones stand out. Keep the background bed lower and leave headroom for hits. Menus can be a "breathing spot".
- **Repetition and monotony:** find "the sweet spot between the boredom of monotony and the safety of recognition". Split one-shots into layers and randomise each one: five variants per layer gives 125 combinations. A single odd-sounding sample gets noticed.
- **Clashing pitches:** steady pitched drones that don't fit the music annoy. In one 19-player test, the out-of-tune group quit a minute or two earlier. Notch out a clashing peak.
- **Sounds fighting for the same frequencies:** Split/Second analysed the music and the player's engine with FFT. It cut only the clashing bands, and only in the music (a 356-band EQ), so the engine kept its space without anything being turned up. Sub-mixes duck each other with volume and high/low-pass filters, by game state.

## 4. Where our sound went wrong, by this

- **No load difference:** the chip engine's character came from square and triangle tones, a steady pitched sound. Games avoid exactly that, and it rings like the drone that tires drivers.
- **Hiss and whistles:** squeal hiss, turbo whistle and gear whine added steady high content, the treble games use sparingly. (Already off or softened in steps 8–12.)
- **Too clean:** step 1's physical pulse engine was the right family. But it was called "static": its firings were too regular and clean, with little jitter or grit, and load didn't change it enough.

## 5. Options for us

We have no recordings, so there are three ways to go.

**A. Better procedural engine:** step 1's family, done the way current procedural work does it.

- **Pulses:** each firing a short pulse with a fast pitch drop and an attack click, like a kick drum. One open synth drops 120 → 45 Hz over about 30 ms. It fades before the next firing so high rpm doesn't smear.
- **Order and jitter:** firings follow the real order and bank offsets, with per-cycle jitter.
- **Exhaust:** per bank, a short comb or Karplus-Strong resonator, low-passed in the feedback.
- **Grit:** gentle oversampled saturation, and a peak around 800 Hz–2.5 kHz.
- **Load:** throttle changes the pulse shape, the filter, the grit and the intake noise together, not just the level.

**B. Recordings:** CC0 or licensed engine recordings, or our own, recorded with a phone at the exhaust. Play them as crossfaded loops or grains. This is the most realistic, and it's what the games do. It needs recording or sourcing, and fits less with making every asset ourselves.

**C. Hybrid:** build A, then render it to loops at fixed rpm steps (on and off load) for the Godot games. Play those loops as games do.

**For the mix, whichever we pick:**

- the engine carries the low-mids;
- tyres are a low rumble, with a squeal that's present but short;
- one-shots get headroom above a lower bed;
- layered, randomised hits;
- a gentle limiter;
- nothing steady above about 3 kHz.

## Sources

- [The Car Engine Sound Primer, Mike Caviezel (BOOM Library)](https://www.boomlibrary.com/blog/the-car-engine-sound-primer-mike-caviezel/). Only partly read: the page cut off, so its loop and crossfade numbers come from a summary of the rest.
- [Vehicle engine design: Project CARS, Forza Motorsport 5 and REV (Designing Sound)](https://designingsound.org/2014/08/11/vehicle-engine-design-project-cars-forza-motorsport-5-and-rev/)
- [Capturing engine sounds for games, Greg Hill (Game Developer)](https://gamedeveloper.com/audio/capturing-engine-sounds-for-games)
- [Racing Game Sound Study (Lost Chocolate Lab)](http://blog.lostchocolatelab.com/2012/05/racing-game-sound-study.html)
- [Black Rock on avoiding the audio overload of racing games (MCV)](https://mcvuk.com/?p=123130)
- [Soundscapes: what sound does to games and brains (Game Developer)](https://gamedeveloper.com/audio/soundscapes-what-sound-does-to-games-and-brains)
- [Game audio immersion, Bjørn Jacobsen (A Sound Effect)](https://www.asoundeffect.com/game-audio-immersion/)
- [Pulse-Train-Resonator engine audio (arXiv 2603.09391)](https://arxiv.org/html/2603.09391)
- [engine-sound-synth (GitHub, rawcommit-dev)](https://github.com/rawcommit-dev/engine-sound-synth)
- [en: Web Audio engine sound generator (GitHub, SpudzzDev)](https://github.com/SpudzzDev/en)
- Not read (blocked or timed out), only cited from search summaries: [af Malmborg, Evaluation of Car Engine Sound Design Methods in Video Games](https://www.diva-portal.org/smash/get/diva2:1557027/FULLTEXT01.pdf) and [Baldan et al. 2015, physically informed engine sound](https://core.ac.uk/download/53578982.pdf).
