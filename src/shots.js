// recipe: wave 'square' | 'triangle', pitch Hz, drop (pitch ratio at the end), length ms,
// noise 0..1 (share of noise), noisePitch Hz (its clock), metallic 0/1, level.
// A list of recipes plays them together, as layers.
export const DEFAULT_SHOTS = {
    tone: 4000,
    volume: 0.8,
    landing: { wave: 'triangle', pitch: 150, drop: 0.3, length: 260, noise: 0.35, noisePitch: 2000, metallic: 0, level: 0.9 },
    bumpStop: { wave: 'square', pitch: 180, drop: 0.5, length: 60, noise: 0.3, noisePitch: 3000, metallic: 0, level: 0.35 },
    shift: { wave: 'square', pitch: 900, drop: 0.7, length: 25, noise: 0.5, noisePitch: 8000, metallic: 1, level: 0.25 },
    impact: {
        wood: [
            { name: 'knock', wave: 'triangle', pitch: 220, drop: 0.5, length: 90, noise: 0.35, noisePitch: 2500, metallic: 0, level: 0.7 },
            { name: 'splinter', from: 0.5, wave: 'square', pitch: 400, drop: 0.6, length: 140, noise: 0.95, noisePitch: 6000, metallic: 0, level: 0.35 },
        ],
        metal: [
            { name: 'clank', wave: 'square', pitch: 900, drop: 0.6, length: 40, noise: 0.6, noisePitch: 7000, metallic: 1, level: 0.35 },
            { name: 'drum', wave: 'triangle', pitch: 150, drop: 0.9, length: 300, noise: 0.1, noisePitch: 1000, metallic: 0, level: 0.8 },
        ],
        stone: [
            { name: 'thud', wave: 'triangle', pitch: 90, drop: 0.5, length: 160, noise: 0.45, noisePitch: 1200, metallic: 0, level: 0.9 },
            { name: 'grit', from: 0.3, wave: 'square', pitch: 300, drop: 0.7, length: 120, noise: 1, noisePitch: 4000, metallic: 0, level: 0.3 },
        ],
        plastic: [
            { name: 'tok', wave: 'triangle', pitch: 380, drop: 0.5, length: 45, noise: 0.5, noisePitch: 6000, metallic: 0, level: 0.5 },
            { name: 'skitter', from: 0.3, wave: 'square', pitch: 500, drop: 0.8, length: 160, noise: 0.9, noisePitch: 3000, metallic: 0, level: 0.2 },
        ],
        vehicle: crash(110, 250),
    },
};

// Two vehicles hitting: the weight (thud), the bodywork (crunch), bits flying (debris).
export function crash(thudPitch, thudLength) {
    return [
        { name: 'thud', wave: 'triangle', pitch: thudPitch, drop: 0.4, length: thudLength, noise: 0.25, noisePitch: 1500, metallic: 0, level: 0.9 },
        { name: 'crunch', wave: 'square', pitch: 260, drop: 0.5, length: 180, noise: 0.85, noisePitch: 5000, metallic: 0, level: 0.6 },
        { name: 'debris', from: 0.3, wave: 'square', pitch: 1800, drop: 0.9, length: 90, noise: 0.3, noisePitch: 9000, metallic: 1, level: 0.2 },
        { name: 'boom', from: 0.6, wave: 'triangle', pitch: Math.round(thudPitch * 0.6), drop: 0.5, length: Math.round(thudLength * 1.6), noise: 0.4, noisePitch: 800, metallic: 0, level: 0.8 },
    ];
}

export const layers = (recipe) => [].concat(recipe);

export const MATERIALS = { crate: 'wood', box: 'wood', rock: 'stone', wall: 'stone', cone: 'plastic', barrel: 'metal', wreck: 'vehicle' };
// The playground's vehicle names, for recordings made before impacts said `vehicle`.
const VEHICLES = new Set(['car', 'tank', 'truck', 'pickup', 'monster', 'tow truck', 'bulldozer', '6x6', 'motorbike', 'tuk-tuk']);
export const materialOf = (name, vehicle) => (vehicle || VEHICLES.has(name) ? 'vehicle' : MATERIALS[name] ?? 'metal');

// Vehicles pushed together hit again every few steps: a crash per quarter second, not a rattle.
const MERGE = { bumpStop: 0.08, impact: 0.04, 'impact-vehicle': 0.25 };
// The closing speed (m/s) that counts as the hardest hit: vehicles crash faster than they hit crates.
const FULL = { vehicle: 25, plastic: 8, stone: 10 };
const FULL_DEFAULT = 12;
// A hit this many times harder than the one it would merge into plays anyway.
const HARDER = 1.5;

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
        const window = MERGE[key] ?? MERGE[event.type] ?? 0;
        const last = this.last[key];
        if (window && last && t - last.t < window && t >= last.t && made.strength < last.strength * HARDER) return null;
        this.last[key] = { t, strength: made.strength };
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
                const material = materialOf(e.against, e.vehicle);
                const recipe = shots.impact[material] ?? DEFAULT_SHOTS.impact[material];
                return { key: `impact-${material}`, recipe, strength: clamp(e.closing / (FULL[material] ?? FULL_DEFAULT)), label: `hit ${e.against} (${material}) ${e.closing} m/s` };
            }
            case 'rollover':
                return { key: 'rollover', recipe: shots.impact.vehicle ?? DEFAULT_SHOTS.impact.vehicle, strength: 0.6, label: 'rollover' };
            default:
                return null;
        }
    }
}
