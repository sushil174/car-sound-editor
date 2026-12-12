const PARAMS = [
    { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000 },
    { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1 },
    { name: 'speed', defaultValue: 0, minValue: 0, maxValue: 200 },
    { name: 'reverse', defaultValue: 0, minValue: 0, maxValue: 1 },
];
const REPORT_EVERY = 1024;
const TONE = 9000;

class ExtrasProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return PARAMS.map((p) => ({ ...p, automationRate: 'k-rate' }));
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.p = options.processorOptions.preset;
        this.rpm = 800;
        this.throttle = 0;
        this.speed = 0;
        this.boost = 0;
        this.armed = false;
        this.blow = 1;
        this.blowLevel = 0;
        this.turboPhase = 0;
        this.blowerPhase = 0;
        this.gearPhase = 0;
        this.vib = 0;
        this.lfsr = 1;
        this.clock = 0;
        this.noise = 1;
        this.lp1 = 0;
        this.lp2 = 0;
        this.sinceReport = 0;
        this.port.onmessage = ({ data }) => { if (data.preset) this.p = data.preset; };
    }

    process(_inputs, outputs, parameters) {
        const out = outputs[0][0];
        const p = this.p, sr = this.sr;
        const turbo = p.turbo ?? {}, blower = p.supercharger ?? {}, gears = p.gearWhine ?? {};
        const smooth = 1 - Math.exp(-1 / (0.02 * sr));
        const spoolUp = 1 - Math.exp(-1 / ((turbo.spool ?? 0.8) * sr));
        const spoolDown = 1 - Math.exp(-1 / (0.4 * sr));
        const dump = 1 - Math.exp(-1 / (0.05 * sr));
        const blowStep = 1 / ((turbo.blowOffLength ?? 300) / 1000 * sr);
        const tone = 1 - Math.exp(-2 * Math.PI * TONE / sr);
        const quantize = (v) => Math.round(v * 15) / 15;
        const tri = (phase) => Math.round((phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4) * 7.5) / 7.5;
        const boostFrom = turbo.boostRpm ?? 2500;
        const full = Math.max(boostFrom + 500, p.redline * 0.75);
        const reverse = parameters.reverse[0] > 0.5;

        for (let n = 0; n < out.length; n++) {
            this.rpm += (parameters.rpm[0] - this.rpm) * smooth;
            this.throttle += (parameters.throttle[0] - this.throttle) * smooth;
            this.speed += (parameters.speed[0] - this.speed) * smooth;
            const th = this.throttle;
            let x = 0;

            if (turbo.level > 0 || turbo.blowOff > 0) {
                const target = th * Math.max(0, Math.min(1, (this.rpm - boostFrom) / (full - boostFrom)));
                if (th > 0.6 && this.boost > 0.35) this.armed = true;
                if (this.armed && th < 0.2) {
                    this.armed = false;
                    this.blow = 0;
                    this.blowLevel = this.boost;
                }
                const rate = this.blow < 1 ? dump : target > this.boost ? spoolUp : spoolDown;
                this.boost += (target - this.boost) * rate;

                const f = (turbo.minPitch ?? 600) + ((turbo.pitch ?? 3000) - (turbo.minPitch ?? 600)) * this.boost;
                this.vib += 6 / sr;
                this.turboPhase = (this.turboPhase + f * (1 + 0.004 * Math.sin(this.vib * 2 * Math.PI)) / sr) % 1;
                x += turbo.level * quantize(this.boost ** 2) * tri(this.turboPhase);

                if (this.blow < 1) {
                    const u = this.blow;
                    this.clock += (9000 - 6000 * u) / sr;
                    while (this.clock >= 1) {
                        this.clock -= 1;
                        const bit = (this.lfsr ^ (this.lfsr >> 1)) & 1;
                        this.lfsr = (this.lfsr >> 1) | (bit << 14);
                        this.noise = this.lfsr & 1 ? 1 : -1;
                    }
                    const flutter = turbo.flutter > 0 && (u * (turbo.blowOffLength ?? 300) / 1000 * 22) % 1 < turbo.flutter * 0.6 ? 0.15 : 1;
                    x += (turbo.blowOff ?? 0) * this.blowLevel * quantize(Math.min(1, u / 0.03) * (1 - u) ** 2) * flutter * this.noise;
                    this.blow += blowStep;
                }
            }

            if (blower.level > 0) {
                const f = (blower.pitch ?? 2400) * this.rpm / p.redline;
                this.blowerPhase = (this.blowerPhase + f / sr) % 1;
                const level = blower.level * quantize(Math.min(1, this.rpm / p.redline) * (0.4 + 0.6 * th));
                x += level * (this.blowerPhase < 0.125 ? 1 : -0.14);
            }

            if (gears.level > 0) {
                const f = (gears.pitch ?? 800) * this.speed / 27.8;
                this.gearPhase = (this.gearPhase + f / sr) % 1;
                const level = gears.level * quantize(Math.min(1, this.speed / 8) * (reverse ? gears.reverse ?? 2 : 0.5 + 0.5 * th) / 2);
                x += level * tri(this.gearPhase);
            }

            this.lp1 += (x - this.lp1) * tone;
            this.lp2 += (this.lp1 - this.lp2) * tone;
            out[n] = Math.tanh(this.lp2 * (p.volume ?? 1));
        }

        this.sinceReport += out.length;
        if (this.sinceReport >= REPORT_EVERY) {
            this.sinceReport = 0;
            this.port.postMessage({ boost: this.boost, blowOff: this.blow < 1 });
        }
        return true;
    }
}

registerProcessor('extras', ExtrasProcessor);
