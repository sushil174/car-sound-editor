const WORKLET = new URL('./engine-worklet.js', import.meta.url);
const loaded = new WeakSet();

export class Engine {
    static async create(ctx, preset) {
        if (!loaded.has(ctx)) {
            await ctx.audioWorklet.addModule(WORKLET);
            loaded.add(ctx);
        }
        return new Engine(ctx, preset);
    }

    constructor(ctx, preset) {
        this.ctx = ctx;
        this.node = new AudioWorkletNode(ctx, 'engine', {
            numberOfInputs: 0,
            outputChannelCount: [1],
            processorOptions: { preset },
        });
        this.rpm = this.node.parameters.get('rpm');
        this.throttle = this.node.parameters.get('throttle');
        this.rpm.value = preset.idleRpm;
    }

    setPreset(preset) {
        this.node.port.postMessage({ preset });
    }

    set(rpm, throttle) {
        const t = this.ctx.currentTime;
        this.rpm.setValueAtTime(rpm, t);
        this.throttle.setValueAtTime(throttle, t);
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }
}
