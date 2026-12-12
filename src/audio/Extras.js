const WORKLET = new URL('./extras-worklet.js', import.meta.url);
const loaded = new WeakSet();

// Turbo, supercharger and gear whine. Reports boost back for the engine view.
export class Extras {
    static async create(ctx, preset) {
        if (!loaded.has(ctx)) {
            await ctx.audioWorklet.addModule(WORKLET);
            loaded.add(ctx);
        }
        return new Extras(ctx, preset);
    }

    constructor(ctx, preset) {
        this.ctx = ctx;
        this.boost = 0;
        this.blowOff = false;
        this.node = new AudioWorkletNode(ctx, 'extras', {
            numberOfInputs: 0,
            outputChannelCount: [1],
            processorOptions: { preset },
        });
        this.node.port.onmessage = ({ data }) => { this.boost = data.boost; this.blowOff = data.blowOff; };
    }

    setPreset(preset) {
        this.node.port.postMessage({ preset });
    }

    // state: { rpm, throttle, speed (m/s), reverse (0/1) }
    set(state, t = this.ctx.currentTime) {
        for (const [name, value] of Object.entries(state)) this.node.parameters.get(name)?.setValueAtTime(value, t);
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }
}
