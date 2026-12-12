const MAX_VOICES = 10;

class ShotsProcessor extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.sr = sampleRate;
        this.p = options.processorOptions.shots;
        this.voices = [];
        this.lp1 = 0;
        this.lp2 = 0;
        for (const shot of options.processorOptions.fire ?? []) this.#start(shot);
        this.port.onmessage = ({ data }) => {
            if (data.shots) this.p = data.shots;
            for (const shot of data.fire ?? []) this.#start(shot);
        };
    }

    #start({ recipe: r, strength: s }) {
        if (this.voices.length >= MAX_VOICES) this.voices.shift();
        const length = r.length / 1000 * (0.5 + 0.5 * s);
        this.voices.push({
            r, t: 0, length,
            level: r.level * (0.3 + 0.7 * s),
            pitch: r.pitch * (1.1 - 0.2 * s),
            phase: 0, lfsr: 1, clock: 0, noise: 1,
        });
    }

    process(_inputs, outputs) {
        const out = outputs[0][0];
        const sr = this.sr, p = this.p;
        const tone = 1 - Math.exp(-2 * Math.PI * p.tone / sr);
        for (let n = 0; n < out.length; n++) {
            let x = 0;
            for (let k = this.voices.length - 1; k >= 0; k--) {
                const v = this.voices[k], r = v.r;
                const u = v.t / v.length;
                if (u >= 1) { this.voices.splice(k, 1); continue; }
                const env = Math.min(1, v.t / 0.002) * (1 - u) ** 2;
                const f = v.pitch * r.drop ** u;
                v.phase = (v.phase + f / sr) % 1;
                const wave = r.wave === 'triangle'
                    ? Math.round((v.phase < 0.5 ? v.phase * 2 : 2 - v.phase * 2) * 15) / 7.5 - 1
                    : v.phase < 0.5 ? 1 : -1;
                v.clock += r.noisePitch * r.drop ** u / sr;
                while (v.clock >= 1) {
                    v.clock -= 1;
                    const bit = (v.lfsr ^ (v.lfsr >> (r.metallic ? 6 : 1))) & 1;
                    v.lfsr = (v.lfsr >> 1) | (bit << 14);
                    v.noise = v.lfsr & 1 ? 1 : -1;
                }
                x += v.level * env * ((1 - r.noise) * wave + r.noise * v.noise);
                v.t += 1 / sr;
            }
            this.lp1 += (x - this.lp1) * tone;
            this.lp2 += (this.lp1 - this.lp2) * tone;
            out[n] = Math.tanh(this.lp2 * p.volume);
        }
        return true;
    }
}

registerProcessor('shots', ShotsProcessor);
