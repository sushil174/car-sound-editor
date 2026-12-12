const CYCLE = 720;
const SOUND = 343;
const MAX_PIPE = 6;

// Each firing is a short low thump: a sine whose pitch falls fast, with a
// soft click on its attack, like a kick drum. The thumps of each bank ring
// through that bank's exhaust pipe (a feedback delay), then get a little
// grit, a presence lift and a roll-off. Throttle changes all of it at once.
class ThumpProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [
            { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 20000, automationRate: 'k-rate' },
            { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
        ];
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.p = options.processorOptions.preset;
        this.rpm = 800;
        this.throttle = 0;
        this.crank = 0;
        this.voices = [];
        this.pipes = [0, 1].map(() => ({ line: new Float32Array(Math.ceil(2 * MAX_PIPE / SOUND * sampleRate) + 2), at: 0, lp: 0 }));
        this.clickLp = 0;
        this.intakeLp1 = 0;
        this.intakeLp2 = 0;
        this.mechLp = 0;
        this.mech = 0;
        this.band = { low: 0, band: 0 };
        this.lp1 = 0;
        this.lp2 = 0;
        this.dc = { x: 0, y: 0 };
        this.port.onmessage = ({ data }) => { if (data.preset) this.p = data.preset; };
    }

    #fire(cylinder, bank, th, idleness, gap) {
        const t = this.p.thump;
        const jitter = t.jitter + t.lope * idleness;
        const vary = () => 1 + (Math.random() * 2 - 1) * jitter;
        const span = Math.max(0, Math.min(1, (this.rpm - this.p.idleRpm) / (this.p.redline - this.p.idleRpm)));
        const lift = (1 + t.rpmPitch * span) * (1 + t.bite * th) * (bank ? 1 + t.bankDetune : 1);
        const load = Math.max(t.offLoad + (1 - t.offLoad) * th, (t.idleLevel ?? 0.6) * idleness);
        let level = load * (t.accent[cylinder % t.accent.length] ?? 1) * vary();
        let pop = false;
        if (th < 0.05 && span > 0.35 && Math.random() < t.burble * 0.15) { pop = true; level = Math.max(level, 0.6); }
        this.voices[cylinder] = {
            bank, t: -Math.random() * jitter * gap, phase: 0, level, pop,
            start: t.pitchStart * lift * vary(), end: t.pitchEnd * lift * vary(),
        };
    }

    process(_inputs, outputs, parameters) {
        const out = outputs[0][0];
        const p = this.p, t = p.thump, sr = this.sr;
        const smooth = 1 - Math.exp(-1 / (0.02 * sr));
        const cyl = p.firing.length;
        const banks = [0, 0];

        for (let n = 0; n < out.length; n++) {
            this.rpm += (parameters.rpm[0] - this.rpm) * smooth;
            this.throttle += (parameters.throttle[0] - this.throttle) * smooth;
            const th = this.throttle, rpm = Math.max(1, this.rpm);
            const idleness = Math.max(0, 1 - (rpm - p.idleRpm) / 1000);

            const before = this.crank;
            this.crank += rpm / 60 * 360 / sr;
            for (let i = 0; i < cyl; i++) {
                const a = p.firing[i][0];
                if ((a > before && a <= this.crank) || (a + CYCLE > before && a + CYCLE <= this.crank)) this.#fire(i, p.firing[i][1], th, idleness, 120 / rpm / cyl);
            }
            if (this.crank >= CYCLE) this.crank -= CYCLE;

            const gap = 120 / rpm / cyl;
            const decay = Math.min(t.decay / 1000, 0.6 * gap);
            const sweep = Math.min(t.sweep / 1000, 0.5 * gap);
            const shape = Math.max(0.1, t.shape ?? 1), tanhShape = Math.tanh(shape);
            const body = t.body ?? 0, bodyDecay = Math.min((t.bodyLength ?? 6) / 1000, 0.5 * gap);
            banks[0] = 0; banks[1] = 0;
            let click = 0;
            for (const v of this.voices) {
                if (!v || v.t > Math.max(decay, bodyDecay) * 8) continue;
                if (v.t < 0) { v.t += 1 / sr; continue; }
                const f = v.end + (v.start - v.end) * Math.exp(-v.t / sweep);
                v.phase += f / sr;
                const env = (1 - Math.exp(-v.t / 0.0008)) * Math.exp(-v.t / decay);
                const push = (1 - Math.exp(-v.t / 0.0005)) * Math.exp(-v.t / bodyDecay);
                banks[v.bank] += (Math.tanh(shape * Math.sin(2 * Math.PI * v.phase)) / tanhShape * env + body * push) * v.level;
                click += (Math.random() * 2 - 1) * Math.exp(-v.t / (v.pop ? 0.006 : 0.0015)) * v.level * (v.pop ? 2 : 1);
                v.t += 1 / sr;
            }
            this.clickLp += (click - this.clickLp) * (1 - Math.exp(-2 * Math.PI * t.clickTone / sr));
            banks[0] += this.clickLp * t.click;

            let x = 0;
            for (let b = 0; b < 2; b++) {
                const pipe = this.pipes[b], line = pipe.line;
                const length = t.pipe.length + (b ? t.pipe.bankOffset : 0);
                const delay = Math.max(2, Math.min(line.length - 1, Math.round(2 * length / SOUND * sr)));
                const back = line[(pipe.at - delay + line.length) % line.length];
                pipe.lp += (back - pipe.lp) * (1 - t.pipe.damping);
                const y = banks[b] + t.pipe.feedback * pipe.lp;
                line[pipe.at] = y;
                pipe.at = (pipe.at + 1) % line.length;
                x += y;
            }

            const span = Math.max(0, Math.min(1, (rpm - p.idleRpm) / (p.redline - p.idleRpm)));
            const intakeCut = 1 - Math.exp(-2 * Math.PI * t.intake.tone * (0.6 + 0.8 * span) / sr);
            this.intakeLp1 += ((Math.random() * 2 - 1) - this.intakeLp1) * intakeCut;
            this.intakeLp2 += (this.intakeLp1 - this.intakeLp2) * intakeCut;
            x += this.intakeLp2 * t.intake.level * th * (0.3 + 0.7 * span) * 4;

            if (Math.random() < rpm / 60 * 4 / sr) this.mech = 1;
            this.mech *= Math.exp(-1 / (0.002 * sr));
            this.mechLp += ((Math.random() * 2 - 1) * this.mech - this.mechLp) * (1 - Math.exp(-2 * Math.PI * t.mechanical.tone / sr));
            x += this.mechLp * t.mechanical.level * 3;

            const drive = t.grit + t.gritLoad * th;
            if (drive > 0.01) x = Math.tanh(x * 0.4 * (1 + drive * 3)) / Math.tanh(1 + drive * 3) * 1.2;

            const fc = 2 * Math.sin(Math.PI * t.presenceTone / sr);
            this.band.low += fc * this.band.band;
            const high = x - this.band.low - this.band.band;
            this.band.band += fc * high;
            x += this.band.band * t.presence;

            const cutoff = t.tone * (t.offTone + (1 - t.offTone) * th);
            const lp = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
            this.lp1 += (x - this.lp1) * lp;
            this.lp2 += (this.lp1 - this.lp2) * lp;
            const hp = this.lp2 - this.dc.x + 0.995 * this.dc.y;
            this.dc.x = this.lp2; this.dc.y = hp;
            out[n] = hp * p.volume;
        }
        return true;
    }
}

registerProcessor('thump', ThumpProcessor);
