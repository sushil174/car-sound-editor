export const CHANNEL = 'car-playground-telemetry';
export const FORMAT = 'car-playground-telemetry';

export class Recording {
    constructor(data) {
        if (data.format !== FORMAT) throw new Error('not a car-playground telemetry recording');
        this.data = data;
        this.t = 0;
        this.playing = false;
        this.loop = true;
    }

    get duration() {
        return this.data.frames.length * this.data.step;
    }

    get frame() {
        const { frames, step } = this.data;
        return frames[Math.min(frames.length - 1, Math.max(0, Math.floor(this.t / step)))];
    }

    // The vehicle driven at time t: it changes with V in the playground.
    vehicleAt(t) {
        let name = this.data.vehicle;
        for (const e of this.data.events) if (e.type === 'vehicle' && e.t <= t) name = e.name;
        return name;
    }

    // Events passed over since the last call, in play order. A jump (seeking,
    // or a long frame) passes over nothing.
    passed(from, to) {
        const events = this.data.events;
        if (to >= from && to - from < 0.5) return events.filter((e) => e.t > from && e.t <= to);
        if (to < from && from - to > this.duration - 0.5) return events.filter((e) => e.t > from || e.t <= to);
        return [];
    }

    advance(dt) {
        if (!this.playing) return;
        this.t += dt;
        if (this.t >= this.duration) {
            if (this.loop) this.t %= this.duration;
            else { this.t = this.duration; this.playing = false; }
        }
    }
}

export class Live {
    constructor() {
        this.frame = null;
        this.vehicle = null;
        this.frames = 0;
        this.events = [];
        this.channel = new BroadcastChannel(CHANNEL);
        this.channel.onmessage = ({ data }) => {
            if (data.type === 'frame') { this.frame = data.frame; this.frames++; }
            if (data.type === 'vehicle') this.vehicle = data.name;
            if (data.type === 'event') this.events.push(data.event);
            if (data.type === 'event' && data.event.type === 'vehicle') this.vehicle = data.event.name;
        };
    }

    close() {
        this.channel.close();
    }
}
