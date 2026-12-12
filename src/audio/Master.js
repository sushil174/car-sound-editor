// The whole mix, last: a low-pass to round off the top, and a compressor so
// no one sound spikes above the rest. squash 0..1: 0 leaves the level alone.
export class Master {
    constructor(ctx, settings) {
        this.filter = ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.Q.value = 0.5;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.knee.value = 12;
        this.compressor.attack.value = 0.015;
        this.compressor.release.value = 0.25;
        this.output = ctx.createGain();
        this.input = this.filter;
        this.filter.connect(this.compressor).connect(this.output);
        this.set(settings);
    }

    set({ tone, squash, volume }) {
        this.filter.frequency.value = tone;
        this.compressor.threshold.value = -6 - 24 * squash;
        this.compressor.ratio.value = 1 + 5 * squash;
        this.output.gain.value = volume * (1 + squash);
    }
}
