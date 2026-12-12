const SOUND = 343;
const MAX_DELAY = 2;
const REF = 4;
const JUMP = 30;

class ListenerProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [{ name: 'distance', defaultValue: 0, minValue: 0, maxValue: 600, automationRate: 'k-rate' }];
    }

    constructor(options) {
        super();
        this.sr = sampleRate;
        this.line = new Float32Array(Math.ceil(MAX_DELAY * sampleRate));
        this.write = 0;
        this.d = 0;
        this.air = 0;
        this.echo = new Float32Array(Math.ceil(0.5 * sampleRate));
        this.echoAt = 0;
        this.echoLp = 0;
        this.room = options.processorOptions.room;
        this.port.onmessage = ({ data }) => { if (data.room) this.room = data.room; };
    }

    process(inputs, outputs, parameters) {
        const input = inputs[0][0], out = outputs[0][0];
        const sr = this.sr, line = this.line, size = line.length, room = this.room;
        const target = Math.min(parameters.distance[0], (MAX_DELAY - 0.01) * SOUND);
        const follow = 1 - Math.exp(-1 / (0.03 * sr));
        if (Math.abs(target - this.d) > JUMP) this.d = target;
        const echoLength = Math.max(1, Math.round(room.delay / 1000 * sr));
        const damp = 1 - Math.exp(-2 * Math.PI * (room.damp ?? 4000) / sr);

        for (let n = 0; n < out.length; n++) {
            line[this.write] = input ? input[n] : 0;
            this.d += (target - this.d) * follow;
            const back = this.d / SOUND * sr;
            let read = this.write - back;
            if (read < 0) read += size;
            const i = Math.floor(read), frac = read - i;
            const x = line[i] * (1 - frac) + line[(i + 1) % size] * frac;
            this.write = (this.write + 1) % size;

            const cutoff = 18000 / (1 + this.d / 40);
            this.air += (x - this.air) * (1 - Math.exp(-2 * Math.PI * cutoff / sr));
            const dry = this.air * Math.min(1, REF / Math.max(this.d, 0.001));

            let y = dry;
            if (room.wet > 0) {
                const at = (this.echoAt + this.echo.length - echoLength) % this.echo.length;
                const delayed = this.echo[at];
                this.echoLp += (delayed - this.echoLp) * damp;
                this.echo[this.echoAt] = dry + this.echoLp * room.feedback;
                this.echoAt = (this.echoAt + 1) % this.echo.length;
                y += this.echoLp * room.wet;
            }
            out[n] = y;
        }
        return true;
    }
}

registerProcessor('listener', ListenerProcessor);
