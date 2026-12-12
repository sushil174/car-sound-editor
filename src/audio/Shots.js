const WORKLET = new URL('./shots-worklet.js', import.meta.url);
const loaded = new WeakSet();

export class Shots {
    static async create(ctx, shots, fire = []) {
        if (!loaded.has(ctx)) {
            await ctx.audioWorklet.addModule(WORKLET);
            loaded.add(ctx);
        }
        return new Shots(ctx, shots, fire);
    }

    constructor(ctx, shots, fire) {
        this.node = new AudioWorkletNode(ctx, 'shots', {
            numberOfInputs: 0,
            outputChannelCount: [1],
            processorOptions: { shots, fire },
        });
    }

    setShots(shots) {
        this.node.port.postMessage({ shots });
    }

    // shot: { recipe, strength } from shotFor()
    fire(shot) {
        this.node.port.postMessage({ fire: [shot] });
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }
}
