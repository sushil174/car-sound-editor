// recipe: wave 'square' | 'triangle', pitch Hz, drop (pitch ratio at the end), length ms,
// noise 0..1 (share of noise), noisePitch Hz (its clock), metallic 0/1, level
export const DEFAULT_SHOTS = {
    tone: 4000,
    volume: 0.8,
    landing: { wave: 'triangle', pitch: 150, drop: 0.3, length: 260, noise: 0.35, noisePitch: 2000, metallic: 0, level: 0.9 },
    bumpStop: { wave: 'square', pitch: 180, drop: 0.5, length: 60, noise: 0.3, noisePitch: 3000, metallic: 0, level: 0.35 },
    shift: { wave: 'square', pitch: 900, drop: 0.7, length: 25, noise: 0.5, noisePitch: 8000, metallic: 1, level: 0.25 },
    impact: {
        wood: { wave: 'square', pitch: 320, drop: 0.5, length: 120, noise: 0.5, noisePitch: 3000, metallic: 0, level: 0.7 },
        metal: { wave: 'square', pitch: 420, drop: 0.8, length: 300, noise: 0.45, noisePitch: 6000, metallic: 1, level: 0.8 },
        stone: { wave: 'triangle', pitch: 200, drop: 0.4, length: 180, noise: 0.6, noisePitch: 2500, metallic: 0, level: 0.85 },
        plastic: { wave: 'square', pitch: 600, drop: 0.6, length: 70, noise: 0.3, noisePitch: 5000, metallic: 0, level: 0.4 },
    },
};

export const MATERIALS = { crate: 'wood', box: 'wood', rock: 'stone', wall: 'stone', cone: 'plastic' };
export const materialOf = (name) => MATERIALS[name] ?? 'metal';

const MERGE = { bumpStop: 0.08, impact: 0.04 };

// Telemetry events into one-shots. Bursts (four bump stops on a landing, a
// crate hit over several steps) are merged: one sound per type and window.
export class ShotMaker {
    constructor() {
        this.last = {};
    }

    reset() {
        this.last = {};
    }

    shotFor(event, shots, t = event.t) {
        const made = this.#make(event, shots);
        if (!made) return null;
        const key = made.key;
        const window = MERGE[event.type] ?? 0;
        if (window && this.last[key] !== undefined && t - this.last[key] < window && t >= this.last[key]) return null;
        this.last[key] = t;
        return { recipe: made.recipe, strength: made.strength, label: made.label };
    }

    #make(e, shots) {
        const clamp = (v) => Math.max(0.05, Math.min(1, v));
        switch (e.type) {
            case 'landing':
                return { key: 'landing', recipe: shots.landing, strength: clamp(e.speed / 8), label: `landing ${e.speed} m/s` };
            case 'bumpStop':
                return { key: 'bumpStop', recipe: shots.bumpStop, strength: 0.6, label: 'bump stop' };
            case 'shift':
                return { key: 'shift', recipe: shots.shift, strength: 1, label: `shift ${e.from} → ${e.to}` };
            case 'impact': {
                if (e.closing < 1.5) return null;
                const material = materialOf(e.against);
                return { key: `impact-${material}`, recipe: shots.impact[material], strength: clamp(e.closing / 12), label: `hit ${e.against} (${material}) ${e.closing} m/s` };
            }
            case 'rollover':
                return { key: 'rollover', recipe: shots.impact.metal, strength: 0.8, label: 'rollover' };
            default:
                return null;
        }
    }
}
