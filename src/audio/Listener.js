const WORKLET = new URL('./listener-worklet.js', import.meta.url);

export const SOUND_SPEED = 343;
export const ROOMS = {
    open: { delay: 50, feedback: 0, wet: 0 },
    street: { delay: 70, feedback: 0.3, wet: 0.35, damp: 5000 },
    tunnel: { delay: 110, feedback: 0.65, wet: 0.6, damp: 2500 },
    garage: { delay: 30, feedback: 0.5, wet: 0.4, damp: 3500 },
};

// Where the sound is heard from: a delay of distance / speed of sound (doppler
// comes from that delay changing), quieter and duller with distance, and an echo.
export class Listener {
    static async create(ctx, room = 'open') {
        await ctx.audioWorklet.addModule(WORKLET);
        return new Listener(ctx, room);
    }

    constructor(ctx, room) {
        this.ctx = ctx;
        this.node = new AudioWorkletNode(ctx, 'listener', {
            numberOfInputs: 1,
            outputChannelCount: [1],
            processorOptions: { room: ROOMS[room] },
        });
        this.distance = this.node.parameters.get('distance');
    }

    setRoom(room) {
        this.node.port.postMessage({ room: ROOMS[room] });
    }

    set(distance) {
        this.distance.setValueAtTime(distance, this.ctx.currentTime);
    }

    connect(destination) {
        this.node.connect(destination);
        return destination;
    }
}
