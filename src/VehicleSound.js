import { Engine, processorFor } from './audio/Engine.js';
import { Road } from './audio/Road.js';
import { Shots } from './audio/Shots.js';
import { Extras } from './audio/Extras.js';
import { Listener } from './audio/Listener.js';
import { Master } from './audio/Master.js';
import { DEFAULT_ROAD, roadState } from './road.js';
import { DEFAULT_SHOTS, ShotMaker } from './shots.js';
import { withExtras, extrasState } from './extras.js';
import { SoundGearbox } from './gearbox.js';

// A vehicle's whole sound, played from telemetry frames and events.
// sounds: the editor's sounds.json. The game calls frame() as it draws,
// event() as things happen, and setVehicle() when the vehicle changes.
export class VehicleSound {
    static async create(ctx, sounds, vehicle) {
        const preset = pick(sounds, vehicle);
        const parts = {
            engine: await Engine.create(ctx, preset),
            road: await Road.create(ctx, preset.road ?? DEFAULT_ROAD),
            shots: await Shots.create(ctx, preset.shots ?? DEFAULT_SHOTS),
            extras: await Extras.create(ctx, preset),
            listener: await Listener.create(ctx),
        };
        return new VehicleSound(ctx, sounds, preset, parts);
    }

    constructor(ctx, sounds, preset, parts) {
        this.ctx = ctx;
        this.sounds = sounds;
        this.preset = preset;
        Object.assign(this, parts);
        this.maker = new ShotMaker();
        this.gearbox = new SoundGearbox();
        this.mix = ctx.createGain();
        this.output = ctx.createGain();
        this.master = new Master(ctx, preset.master);
        for (const part of [this.engine, this.road, this.shots, this.extras]) part.connect(this.mix);
        this.mix.connect(this.master.input);
        this.master.output.connect(this.listener.node).connect(this.output);
    }

    connect(destination) {
        this.output.connect(destination);
        return destination;
    }

    get boost() {
        return this.extras.boost;
    }

    async setVehicle(name) {
        const next = pick(this.sounds, name);
        if (next.name === this.preset.name) return;
        const restyle = processorFor(next) !== processorFor(this.preset);
        this.preset = next;
        if (restyle) {
            const old = this.engine;
            this.engine = await Engine.create(this.ctx, next);
            this.engine.connect(this.mix);
            old.disconnect();
        }
        this.engine.setPreset(next);
        this.road.setRoad(next.road ?? DEFAULT_ROAD);
        this.shots.setShots(next.shots ?? DEFAULT_SHOTS);
        this.extras.setPreset(next);
        this.master.set(next.master);
        this.maker.reset();
        this.gearbox = new SoundGearbox();
    }

    // Returns the frame as heard: with the sound gearbox's rpm and gear if it had none.
    frame(raw) {
        if (!raw) return raw;
        const p = this.preset;
        const frame = this.gearbox.fill(raw, p);
        if (this.gearbox.shifted) this.event(this.gearbox.shifted);
        this.engine.set(frame.rpm ?? p.idleRpm, frame.throttle ?? 0);
        this.road.set(roadState(frame, p.road ?? DEFAULT_ROAD));
        this.extras.set(extrasState(frame, p.idleRpm));
        return frame;
    }

    event(e) {
        const shot = this.maker.shotFor(e, this.preset.shots ?? DEFAULT_SHOTS, e.t);
        if (shot) this.shots.fire(shot);
        return shot;
    }

    listenFrom(distance, room) {
        this.listener.set(distance);
        if (room) this.listener.setRoom(room);
    }

    set volume(v) {
        this.output.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    }
}

// The vehicle's default preset, else the first one: a vehicle with no sound
// of its own borrows one rather than going silent.
function pick(sounds, vehicle) {
    const name = sounds.defaults?.[vehicle];
    const preset = sounds.presets.find((p) => p.name === name) ?? sounds.presets[0];
    return withExtras(structuredClone(preset));
}
