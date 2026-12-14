const PARAMS = ['speed', 'squeal', 'roll', 'rollPitch', 'crunch', 'contact'];

class RoadProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return PARAMS.map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 1000, automationRate: 'k-rate' }));
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.p = options.processorOptions.road;
        this.now = Object.fromEntries(PARAMS.map((n) => [n, 0]));
        this.squealPhase = 0;
        this.judderPhase = 0;
        this.hissClock = 0;
        this.hiss = 1;
        this.hissLfsr = 1;
        this.hissHp = 0;
        this.hissLp = 0;
        this.lfsr = 1;
        this.rollClock = 0;
        this.rollValue = 0;
        this.grain = 0;
        this.grainNoise = 0;
        this.windLp = 0;
        this.lp1 = 0;
        this.lp2 = 0;
        this.port.onmessage = ({ data }) => { if (data.road) this.p = data.road; };
    }

    process(_inputs, outputs, parameters) {
        const out = outputs[0][0];
        const p = this.p, sr = this.sr, now = this.now;
        const smooth = 1 - Math.exp(-1 / (0.03 * sr));
        const tone = 1 - Math.exp(-2 * Math.PI * p.tone / sr);
        const grainFall = Math.exp(-1 / (0.003 * sr));
        const q = (v) => Math.round(Math.min(1, Math.max(0, v)) * 15) / 15;

        for (let n = 0; n < out.length; n++) {
            for (const name of PARAMS) now[name] += (parameters[name][0] - now[name]) * smooth;
            const speed = now.speed, contact = now.contact;

            // Sliding rubber: mostly noise, a little steady tone, chattering in volume (stick and slip).
            const sq = p.squeal;
            this.hissClock += sq.pitch * 5 / sr;
            while (this.hissClock >= 1) {
                this.hissClock -= 1;
                const bit = (this.hissLfsr ^ (this.hissLfsr >> 1)) & 1;
                this.hissLfsr = (this.hissLfsr >> 1) | (bit << 14);
                this.hiss = this.hissLfsr & 1 ? 1 : -1;
            }
            this.hissHp += (this.hiss - this.hissHp) * (1 - Math.exp(-2 * Math.PI * sq.pitch * 0.5 / sr));
            this.squealPhase = (this.squealPhase + sq.pitch / sr) % 1;
            this.hissLp += (this.hiss - this.hissHp - this.hissLp) * (1 - Math.exp(-2 * Math.PI * sq.pitch * 1.5 / sr));
            this.judderPhase = (this.judderPhase + sq.warbleRate / sr) % 1;
            const judder = 1 - sq.warble * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.judderPhase));
            const toneShare = sq.tone ?? 0.15;
            const triangle = 4 * Math.abs(this.squealPhase - 0.5) - 1;
            const rubber = (1 - toneShare) * 1.2 * this.hissLp + toneShare * triangle;
            const squeal = rubber * judder * q(sq.level) * now.squeal * now.squeal;

            this.rollClock += p.roll.pitch * now.rollPitch * (0.2 + speed / 20) * 1000 / sr;
            while (this.rollClock >= 1) {
                this.rollClock -= 1;
                const bit = (this.lfsr ^ (this.lfsr >> 1)) & 1;
                this.lfsr = (this.lfsr >> 1) | (bit << 14);
                this.rollValue = this.lfsr & 1 ? 1 : -1;
            }
            const roll = this.rollValue * q(p.roll.level) * now.roll * Math.min(1, speed / 30) * contact;

            if (Math.random() < now.crunch * p.crunch.rate * speed / sr) this.grain = 0.5 + Math.random() * 0.5;
            this.grain *= grainFall;
            const crunch = (Math.random() * 2 - 1) * this.grain * q(p.crunch.level) * contact;

            const windCut = 1 - Math.exp(-2 * Math.PI * (200 + speed * 30) / sr);
            this.windLp += ((Math.random() * 2 - 1) - this.windLp) * windCut;
            const wind = this.windLp * p.wind.level * Math.min(1, (speed / 40) ** 2);

            const x = squeal + roll + crunch + wind;
            this.lp1 += (x - this.lp1) * tone;
            this.lp2 += (this.lp1 - this.lp2) * tone;
            out[n] = this.lp2 * p.volume;
        }
        return true;
    }
}

registerProcessor('road', RoadProcessor);
