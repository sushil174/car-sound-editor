const WORKLETS = [
    new URL('./engine-worklet.js', import.meta.url),
    new URL('./chip-worklet.js', import.meta.url),
];
const loaded = new WeakSet();

// style 'pulse': the physical model (engine-worklet); 'chip': 8-bit (chip-worklet).
export const processorFor = (preset) => (preset.style === 'chip' ? 'chip' : 'engine');

export class Engine {
    static async create(ctx, preset) {
        if (!loaded.has(ctx)) {
            await Promise.all(WORKLETS.map((url) => ctx.audioWorklet.addModule(url)));
            loaded.add(ctx);
        }
        return new Engine(ctx, preset);
    }

    constructor(ctx, preset) {
        this.ctx = ctx;
        this.processor = processorFor(preset);
        this.node = new AudioWorkletNode(ctx, this.processor, {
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

    disconnect() {
        this.node.disconnect();
    }
}
