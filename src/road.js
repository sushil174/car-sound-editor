export const DEFAULT_ROAD = {
    squeal: { level: 0.45, pitch: 1400, tone: 0.15, warble: 0.35, warbleRate: 28, slipFull: 0.2 },
    roll: { level: 0.3, pitch: 1 },
    crunch: { level: 0.6, rate: 4 },
    wind: { level: 0.15 },
    tone: 5000,
    volume: 0.6,
    surfaces: {
        asphalt: { roll: 0.5, pitch: 1, crunch: 0, squeal: 1 },
        dirt: { roll: 0.8, pitch: 0.6, crunch: 0.5, squeal: 0.15 },
        grass: { roll: 0.5, pitch: 0.4, crunch: 0.2, squeal: 0.05 },
        sand: { roll: 0.8, pitch: 0.3, crunch: 0.3, squeal: 0 },
        mud: { roll: 1, pitch: 0.2, crunch: 0.15, squeal: 0 },
        bog: { roll: 1, pitch: 0.15, crunch: 0.1, squeal: 0 },
        ice: { roll: 0.15, pitch: 1.5, crunch: 0, squeal: 0.3 },
        rock: { roll: 0.9, pitch: 0.8, crunch: 0.6, squeal: 0.5 },
        scree: { roll: 0.9, pitch: 0.7, crunch: 1, squeal: 0.1 },
        water: { roll: 1, pitch: 0.25, crunch: 0.4, squeal: 0 },
    },
};

export const SURFACES = Object.keys(DEFAULT_ROAD.surfaces);

// What the tyres are doing in a telemetry frame, as the road worklet's inputs.
export function roadState(frame, road) {
    const wheels = frame.wheels ?? [];
    const touching = wheels.filter((w) => w.touching);
    const contact = wheels.length ? touching.length / wheels.length : frame.airborne ? 0 : 1;
    const speed = frame.speed ?? 0;

    let slide = 0;
    for (const w of touching) if (w.sliding && w.slip !== null) slide = Math.max(slide, Math.abs(w.slip) / road.squeal.slipFull);
    if (frame.wheelspin) slide = Math.max(slide, 0.8 * (frame.throttle ?? 0));
    if (frame.locked && speed > 1) slide = Math.max(slide, Math.min(1, speed / 5));
    if (speed < 1 && !frame.wheelspin) slide = 0;
    slide = Math.min(1, slide) * (contact > 0 ? 1 : 0);

    const mix = { roll: 0, pitch: 0, crunch: 0, squeal: 0, scrape: 0 };
    const on = touching.length ? touching : [{ surface: 'asphalt' }];
    for (const w of on) {
        const s = road.surfaces[w.surface] ?? road.surfaces.asphalt;
        for (const k of ['roll', 'pitch', 'crunch', 'squeal']) mix[k] += s[k] / on.length;
        if (s.crunch > 0) mix.scrape += (1 - s.squeal) * 0.5 / on.length;
    }
    return {
        speed,
        squeal: slide * mix.squeal,
        roll: mix.roll,
        rollPitch: mix.pitch,
        crunch: mix.crunch + slide * mix.scrape,
        contact,
    };
}

// The same, from the hand sliders: one surface under every wheel.
export function manualRoadState({ speed, slide, surface }, road) {
    const frame = {
        speed: speed / 3.6,
        wheels: [{ touching: true, sliding: slide > 0, slip: slide * road.squeal.slipFull, surface }],
    };
    return roadState(frame, road);
}
