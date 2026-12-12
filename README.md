# Car Sound Editor

Designs vehicle sounds by synthesizing them from the physics of [car-playground](https://github.com/sushil174/car-playground): engine rpm, throttle, gear, and later the tyres, landings and hits. Sounds are tuned with sliders while a recorded or live drive plays. The engine is procedural: a kick and a push per cylinder firing, through an exhaust pipe (docs/13). Two versions can be flipped between with A/B. **Export sounds.zip** saves the presets, the one-shot WAVs, and a `sound/` folder a web game can drop in to play them (the playground does).

Plain JS and Web Audio. No build step and no libraries, like the playground.

## Running it

Serve the folder that holds both repos, so the editor and the playground share an address. Live telemetry needs that.

```
cd ~/personal
python3 -m http.server 8000
```

- Editor: http://localhost:8000/car-sound-editor/
- Playground: http://localhost:8000/car-playground/

Press **Start audio**, then choose a source:
- **By hand:** rpm and throttle sliders.
- **Recording:** a file recorded in the playground with P.
- **Live:** in the playground press O, then drive.

The docs explain each step: [docs/README.md](docs/README.md).
