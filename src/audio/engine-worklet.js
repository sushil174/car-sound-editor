const SPEED_OF_SOUND = 343;
const CYCLE = 720;

class Biquad {
    constructor() {
        this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
        this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
    }

    #set(b0, b1, b2, a0, a1, a2) {
        this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    }

    lowpass(f, q, sr) {
        const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q);
        this.#set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a);
    }

    bandpass(f, q, sr) {
        const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q);
        this.#set(a, 0, -a, 1 + a, -2 * c, 1 - a);
    }

    run(x) {
        const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
        this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
        return y;
    }
}

// A pipe open at the far end: the pulse comes back inverted after the round
// trip, so it rings at odd multiples of c / 4L.
class Pipe {
    constructor(sr) {
        this.buffer = new Float32Array(Math.ceil(sr * 0.1));
        this.write = 0;
        this.damped = 0;
    }

    run(x, delay, reflection, damping) {
        const n = this.buffer.length;
        let read = this.write - delay;
        if (read < 0) read += n;
        const i = Math.floor(read), frac = read - i;
        const back = this.buffer[i] * (1 - frac) + this.buffer[(i + 1) % n] * frac;
        this.damped += (1 - damping) * (back - this.damped);
        const y = x - reflection * this.damped;
        this.buffer[this.write] = y;
        this.write = (this.write + 1) % n;
        return y;
    }
}

function seeded(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

class EngineProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [
            { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000, automationRate: 'k-rate' },
            { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
        ];
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.crank = 0;
        this.rpm = 800;
        this.throttle = 0;
        this.pulses = [];
        this.bank = new Float64Array(2);
        this.pipes = [new Pipe(this.sr), new Pipe(this.sr)];
        this.muffler = new Biquad();
        this.intake = new Biquad();
        this.dc = { x: 0, y: 0 };
        this.random = Math.random;
        this.setPreset(options.processorOptions.preset);
        this.port.onmessage = ({ data }) => { if (data.preset) this.setPreset(data.preset); };
    }

    setPreset(p) {
        this.p = p;
        const r = seeded(p.seed);
        this.strength = p.firing.map(() => 1 + p.pulse.variation * (r() * 2 - 1));
    }

    #fire(i) {
        const { pulse, crackle } = this.p;
        const rnd = this.random;
        const idle = Math.max(0, 1 - this.rpm / 3000);
        const load = pulse.offLoad + (1 - pulse.offLoad) * this.throttle;
        this.pulses.push({
            t: -rnd() * pulse.lope * idle * 0.004,
            amp: load * this.strength[i] * (1 + pulse.jitter * (rnd() * 2 - 1)) * (1 + pulse.lope * idle * (rnd() - 0.5)),
            bank: this.p.firing[i][1],
            pitch: pulse.pitch * (1 + pulse.bite * this.throttle),
            decay: pulse.decay / 1000,
            noise: pulse.noise,
        });
        if (this.throttle < 0.05 && this.rpm > 2500 && rnd() < crackle * 0.15) {
            this.pulses.push({ t: -rnd() * 0.01, amp: crackle * (1 + rnd()), bank: this.p.firing[i][1], pitch: pulse.pitch * 3, decay: 0.0015, noise: 0.9 });
        }
    }

    process(_inputs, outputs, parameters) {
        const out = outputs[0][0];
        const p = this.p, sr = this.sr, rnd = this.random;
        const targetRpm = parameters.rpm[0], targetThrottle = parameters.throttle[0];
        const smooth = 1 - Math.exp(-1 / (0.015 * sr));
        const throttleNow = this.throttle + (targetThrottle - this.throttle) * Math.min(1, smooth * out.length);
        const rpmNow = this.rpm + (targetRpm - this.rpm) * Math.min(1, smooth * out.length);
        const redline = p.redline;

        this.muffler.lowpass(p.muffler.cutoff * (1 + p.muffler.open * throttleNow), 0.8, sr);
        this.intake.bandpass(p.intake.pitch * (0.5 + rpmNow / redline), 2, sr);
        const intakeGain = p.intake.level * throttleNow * (0.3 + rpmNow / redline);
        const delays = [0, 1].map((b) => 2 * (p.pipe.length + b * p.pipe.bankOffset) / SPEED_OF_SOUND * sr);
        const firing = p.firing;

        for (let n = 0; n < out.length; n++) {
            this.rpm += (targetRpm - this.rpm) * smooth;
            this.throttle += (targetThrottle - this.throttle) * smooth;
            const before = this.crank;
            this.crank += this.rpm / 60 * 360 / sr;
            for (let i = 0; i < firing.length; i++) {
                const a = firing[i][0];
                if ((a > before && a <= this.crank) || (a + CYCLE > before && a + CYCLE <= this.crank)) this.#fire(i);
            }
            if (this.crank >= CYCLE) this.crank -= CYCLE;

            const bank = this.bank;
            bank[0] = bank[1] = 0;
            for (let k = this.pulses.length - 1; k >= 0; k--) {
                const q = this.pulses[k];
                if (q.t >= 0) {
                    const env = Math.exp(-q.t / q.decay);
                    bank[q.bank] += q.amp * env * ((1 - q.noise) * Math.sin(2 * Math.PI * q.pitch * q.t) + q.noise * (rnd() * 2 - 1));
                }
                q.t += 1 / sr;
                if (q.t > q.decay * 7) this.pulses.splice(k, 1);
            }

            let x = 0;
            for (let b = 0; b < 2; b++) x += this.pipes[b].run(bank[b], delays[b], p.pipe.reflection, p.pipe.damping);
            x = this.muffler.run(x) + this.intake.run(rnd() * 2 - 1) * intakeGain;

            const hp = x - this.dc.x + 0.995 * this.dc.y;
            this.dc.x = x; this.dc.y = hp;
            out[n] = Math.tanh(p.drive * hp) / p.drive * p.volume;
        }
        return true;
    }
}

registerProcessor('engine', EngineProcessor);
