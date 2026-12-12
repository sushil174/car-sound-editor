const WORKLET = new URL('./shots-worklet.js', import.meta.url);
const loaded = new WeakSet();

// A shot whose recipe is a list plays each layer as its own voice.
const split = (shot) => [].concat(shot.recipe).map((recipe) => ({ ...shot, recipe }));

export class Shots {
    static async create(ctx, shots, fire = []) {
        if (!loaded.has(ctx)) {
            await ctx.audioWorklet.addModule(WORKLET);
            loaded.add(ctx);
        }
        return new Shots(ctx, shots, fire.flatMap(split));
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
        this.node.port.postMessage({ fire: split(shot) });
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }
}
