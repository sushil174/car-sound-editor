const CYCLE = 720;
const DUTIES = [0.125, 0.25, 0.5];

class ChipProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [
            { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000, automationRate: 'k-rate' },
            { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
        ];
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.rpm = 800;
        this.throttle = 0;
        this.crank = 0;
        this.square = 0;
        this.tri = 0;
        this.lfsr = 1;
        this.noiseClock = 0;
        this.noise = 1;
        this.chug = 0;
        this.chugTarget = 0;
        this.lp1 = 0;
        this.lp2 = 0;
        this.pop = 0;
        this.wobble = 0;
        this.wobbleTarget = 0;
        this.wobbleClock = 0;
        this.vibrato = 0;
        this.hold = 0;
        this.held = 0;
        this.dc = { x: 0, y: 0 };
        this.p = options.processorOptions.preset;
        this.port.onmessage = ({ data }) => { if (data.preset) this.p = data.preset; };
    }

    #step(f, phase) {
        return (phase + f / this.sr) % 1;
    }

    #noiseTick(short) {
        const tap = short ? 6 : 1;
        const bit = (this.lfsr ^ (this.lfsr >> tap)) & 1;
        this.lfsr = (this.lfsr >> 1) | (bit << 14);
        this.noise = this.lfsr & 1 ? 1 : -1;
    }

    process(_inputs, outputs, parameters) {
        const out = outputs[0][0];
        const p = this.p, c = p.chip, sr = this.sr;
        const targetRpm = parameters.rpm[0], targetThrottle = parameters.throttle[0];
        const smooth = 1 - Math.exp(-1 / (0.02 * sr));
        const chugFall = Math.exp(-1 / (c.chugDecay / 1000 * sr));
        const chugRise = 1 - Math.exp(-1 / ((c.chugAttack ?? 1.5) / 1000 * sr));
        const tone = 1 - Math.exp(-2 * Math.PI * c.tone / sr);
        const popFall = Math.exp(-1 / (0.004 * sr));
        const holdEvery = sr / c.sampleRate;
        const levels = 2 ** c.bits / 2;

        for (let n = 0; n < out.length; n++) {
            this.rpm += (targetRpm - this.rpm) * smooth;
            this.throttle += (targetThrottle - this.throttle) * smooth;
            const th = this.throttle;

            const before = this.crank;
            this.crank += this.rpm / 60 * 360 / sr;
            for (let i = 0; i < p.firing.length; i++) {
                const a = p.firing[i][0];
                if ((a > before && a <= this.crank) || (a + CYCLE > before && a + CYCLE <= this.crank)) {
                    this.chugTarget = Math.max(this.chugTarget, c.accent[i % c.accent.length]);
                    if (th < 0.05 && this.rpm > 3500 && Math.random() < c.crackle * 0.1) this.pop = 1;
                }
            }
            if (this.crank >= CYCLE) this.crank -= CYCLE;
            this.chug += (this.chugTarget - this.chug) * chugRise;
            this.chugTarget *= chugFall;
            this.pop *= popFall;

            if (--this.wobbleClock <= 0) {
                this.wobbleClock = sr * 0.03;
                this.wobbleTarget = (Math.random() * 2 - 1) * c.wobble * (0.3 + 0.7 * th);
            }
            this.wobble += (this.wobbleTarget - this.wobble) * 0.002;
            this.vibrato = (this.vibrato + c.vibratoRate / sr) % 1;
            const bend = 1 + this.wobble + Math.sin(2 * Math.PI * this.vibrato) * c.vibrato;

            let f = this.rpm / 120 * p.firing.length * c.pitch * bend;
            if (c.semitones) f = 440 * 2 ** (Math.round(12 * Math.log2(Math.max(f, 1) / 440)) / 12);

            this.square = this.#step(f, this.square);
            const duty = DUTIES[Math.min(2, Math.floor((c.duty + th * c.dutyLoad) * 3))];
            const sq = this.square < duty ? 1 : -1;

            this.tri = this.#step(f * c.triangleOctave, this.tri);
            const ramp = this.tri < 0.5 ? this.tri * 2 : 2 - this.tri * 2;
            const tri = Math.round(ramp * 15) / 7.5 - 1;

            this.noiseClock += f * c.noisePitch / sr;
            while (this.noiseClock >= 1) { this.noiseClock -= 1; this.#noiseTick(c.noiseShort); }

            const load = c.offLoad + (1 - c.offLoad) * th;
            const gate = 1 - c.chugDepth + c.chugDepth * this.chug;
            const q = (v) => Math.round(Math.min(1, v) * 15) / 15;
            let x = sq * q(c.square * load) * gate
                + tri * q(c.triangle) * (0.5 + 0.5 * gate)
                + this.noise * (q(c.noise * (0.2 + 0.8 * th)) * gate + c.crackleLevel * this.pop);

            if (--this.hold <= 0) {
                this.hold += holdEvery;
                this.held = Math.round(x * levels) / levels;
            }
            this.lp1 += (this.held - this.lp1) * tone;
            this.lp2 += (this.lp1 - this.lp2) * tone;
            x = this.lp2;
            const hp = x - this.dc.x + 0.995 * this.dc.y;
            this.dc.x = x; this.dc.y = hp;
            out[n] = hp * p.volume;
        }
        return true;
    }
}

registerProcessor('chip', ChipProcessor);
