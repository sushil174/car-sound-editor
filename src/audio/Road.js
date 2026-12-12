const WORKLET = new URL('./road-worklet.js', import.meta.url);
const loaded = new WeakSet();

export class Road {
    static async create(ctx, road) {
        if (!loaded.has(ctx)) {
            await ctx.audioWorklet.addModule(WORKLET);
            loaded.add(ctx);
        }
        return new Road(ctx, road);
    }

    constructor(ctx, road) {
        this.ctx = ctx;
        this.node = new AudioWorkletNode(ctx, 'road', {
            numberOfInputs: 0,
            outputChannelCount: [1],
            processorOptions: { road },
        });
    }

    setRoad(road) {
        this.node.port.postMessage({ road });
    }

    // state: { speed, squeal, roll, rollPitch, crunch, contact } from roadState()
    set(state) {
        const t = this.ctx.currentTime;
        for (const [name, value] of Object.entries(state)) this.node.parameters.get(name)?.setValueAtTime(value, t);
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }

    disconnect() {
        this.node.disconnect();
    }
}
