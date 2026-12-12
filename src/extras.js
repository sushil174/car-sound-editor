// Off by default: a preset without these sections gets them at level 0.
export const DEFAULT_EXTRAS = {
    turbo: { level: 0, spool: 0.8, boostRpm: 2500, minPitch: 600, pitch: 3000, blowOff: 0.5, blowOffLength: 300, flutter: 0 },
    supercharger: { level: 0, pitch: 2400 },
    gearWhine: { level: 0, pitch: 800, reverse: 2 },
    soundGears: { gears: 4, topSpeed: 40, shiftTime: 0.15 },
    master: { tone: 2500, squash: 0.5, volume: 0.5 },
};

export function withExtras(preset) {
    for (const [key, value] of Object.entries(DEFAULT_EXTRAS)) preset[key] = { ...value, ...preset[key] };
    return preset;
}

export function extrasState(frame, idleRpm) {
    return {
        rpm: frame.rpm ?? idleRpm,
        throttle: frame.shifting ? 0 : frame.throttle ?? 0,
        speed: Math.abs(frame.speed ?? 0),
        reverse: (frame.gear ?? 0) < 0 ? 1 : 0,
    };
}
