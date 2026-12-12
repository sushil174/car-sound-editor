// For vehicles whose telemetry has no rpm (no gearbox in the physics):
// a gearbox for the sound only. Each gear reaches the redline at
// topSpeed × (gear / gears)^0.7, so low gears are short, like a real box.
export class SoundGearbox {
    constructor() {
        this.gear = 1;
        this.rpm = null;
        this.shift = 0;
        this.lastT = null;
        this.shifted = null;
    }

    fill(frame, preset) {
        this.shifted = null;
        if (!frame || frame.rpm !== undefined) return frame;
        const g = preset.soundGears, idle = preset.idleRpm, redline = preset.redline;
        const dt = this.lastT === null ? 0 : Math.max(0, Math.min(0.1, frame.t - this.lastT));
        this.lastT = frame.t;
        const forward = frame.forward ?? frame.speed ?? 0;
        const speed = Math.abs(forward);
        const th = frame.throttle ?? 0;
        const top = (gear) => g.topSpeed * (Math.abs(gear) / g.gears) ** 0.7;

        const was = this.gear;
        if (forward < -0.5 && th === 0) this.gear = -1;
        else if (this.gear < 0 && (forward > 0.5 || th > 0)) this.gear = 1;
        else if (this.gear > 0 && this.shift <= 0) {
            if (this.gear < g.gears && speed > top(this.gear) * (th > 0 ? 0.9 : 0.97)) this.gear++;
            else if (this.gear > 1 && speed < top(this.gear - 1) * 0.55) this.gear--;
        }
        if (this.gear !== was) {
            this.shift = g.shiftTime;
            this.shifted = { type: 'shift', from: was, to: this.gear, t: frame.t };
        }
        this.shift -= dt;

        const fromSpeed = idle + (redline - idle) * Math.min(1, speed / top(this.gear));
        const launch = Math.abs(this.gear) === 1 ? idle + (redline - idle) * 0.35 * th : idle;
        const spin = frame.wheelspin ? (redline - idle) * 0.4 * th : 0;
        const target = Math.min(redline, Math.max(fromSpeed, launch) + spin);
        this.rpm = this.rpm === null ? target : this.rpm + (target - this.rpm) * (1 - Math.exp(-dt / 0.12));
        return { ...frame, rpm: Math.round(this.rpm), gear: this.gear, shifting: this.shift > 0 };
    }
}
