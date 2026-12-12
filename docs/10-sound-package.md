# Step 10: the sound package

Exported sounds were only settings plus WAV files, and a game would need the synthesis code to play them. Now the export carries that code too. The zip's `sound/` folder is a drop-in package for any web game: copy it in, give it telemetry, and it plays.

## What's in the zip now

```
sound/                    copy this folder into a game
    sounds.json           every preset, and which vehicle uses which
    VehicleSound.js       the one class a game uses
    road.js shots.js extras.js gearbox.js
    audio/                the worklets and their nodes
wav/<preset>/*.wav        one-shots, hard and soft (step 7)
drive-<preset>.wav        the loaded recording, rendered (step 7)
```

The `sound/` files are copied straight from this repo's `src/` by the export. They're the same code the editor plays, so the game hears what you tuned.

## Using it

```js
const { VehicleSound } = await import('./sound/VehicleSound.js');
const sounds = await (await fetch('./sound/sounds.json')).json();
const ctx = new AudioContext();                        // after a key or click
const player = await VehicleSound.create(ctx, sounds, 'Car');
player.connect(ctx.destination);

player.frame(frame);              // as you draw: a telemetry frame
player.event(e);                  // a landing, hit, shift...: a telemetry event
player.setVehicle('Tank');        // the player switched vehicle
player.listenFrom(25, 'tunnel');  // metres from the vehicle, and a room
player.volume = 0.7;
```

The frames and events are the playground's telemetry format ([its step 26](https://github.com/sushil174/car-playground/blob/main/docs/26-telemetry.md)).

`VehicleSound` builds the same graph as the editor: engine, tyres, one-shots and extras into one mix, then through the listener to its output. It picks a vehicle's preset from `defaults`. A vehicle with no preset of its own borrows the first one rather than going silent. Switching to a preset of the other style (pulse or chip) swaps the engine node.

`frame()` returns the frame as heard. For a vehicle with no gearbox, that includes the rpm and gear from the sound gearbox ([step 11](11-every-vehicle.md)).

## Updating a game

Tune in the editor, export, then replace the game's `sound/` folder with the zip's. The car-playground keeps its copy in `src/sound/` (its step 27).
