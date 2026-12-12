import { Engine } from './audio/Engine.js';
import { Road } from './audio/Road.js';
import { Shots } from './audio/Shots.js';
import { Extras } from './audio/Extras.js';
import { Master } from './audio/Master.js';
import { withExtras, extrasState } from './extras.js';
import { SoundGearbox } from './gearbox.js';
import { DEFAULT_ROAD, roadState } from './road.js';
import { DEFAULT_SHOTS, ShotMaker } from './shots.js';

export const SOUNDS_FORMAT = 'car-sound-editor-sounds';
const RATE = 44100;
// What a web game needs to play sounds.json: copied into the zip's sound/ folder.
const RUNTIME = [
    'VehicleSound.js', 'road.js', 'shots.js', 'extras.js', 'gearbox.js',
    ...['Engine', 'Road', 'Shots', 'Extras', 'Listener', 'Master'].map((n) => `audio/${n}.js`),
    ...['engine', 'chip', 'thump', 'road', 'shots', 'extras', 'listener'].map((n) => `audio/${n}-worklet.js`),
];
const TAIL = 0.05;

export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function wav(samples, rate = RATE) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const v = new DataView(buffer);
    const text = (at, s) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
    text(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
    text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    text(36, 'data'); v.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
    return new Uint8Array(buffer);
}

const CRC = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
const crc32 = (bytes) => {
    let c = 0xffffffff;
    for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};

// Stored (uncompressed) zip: WAVs barely compress, and it keeps this short.
export function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    for (const { name, data } of files) {
        const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
        const nameBytes = new TextEncoder().encode(name);
        const crc = crc32(bytes);
        const header = (size, sig) => {
            const v = new DataView(new ArrayBuffer(size));
            v.setUint32(0, sig, true);
            return v;
        };
        const local = header(30, 0x04034b50);
        local.setUint16(4, 20, true); local.setUint16(12, 0x21, true);
        local.setUint32(14, crc, true); local.setUint32(18, bytes.length, true); local.setUint32(22, bytes.length, true);
        local.setUint16(26, nameBytes.length, true);
        const dir = header(46, 0x02014b50);
        dir.setUint16(4, 20, true); dir.setUint16(6, 20, true); dir.setUint16(14, 0x21, true);
        dir.setUint32(16, crc, true); dir.setUint32(20, bytes.length, true); dir.setUint32(24, bytes.length, true);
        dir.setUint16(28, nameBytes.length, true); dir.setUint32(42, offset, true);
        parts.push(local.buffer, nameBytes, bytes);
        central.push(dir.buffer, nameBytes);
        offset += 30 + nameBytes.length + bytes.length;
    }
    const size = central.reduce((n, p) => n + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

export function soundsJson(presets) {
    const defaults = {};
    for (const p of presets) if (p.vehicle && !defaults[p.vehicle]) defaults[p.vehicle] = p.name;
    return JSON.stringify({ format: SOUNDS_FORMAT, version: 1, defaults, presets }, null, 4);
}

export async function renderShot(recipe, strength, shots, rate = RATE) {
    const seconds = Math.max(...[].concat(recipe).map((r) => r.length)) / 1000 + TAIL;
    const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
    const node = await Shots.create(ctx, shots, [{ recipe, strength }]);
    node.connect(ctx.destination);
    return (await ctx.startRendering()).getChannelData(0);
}

export function shotList(shots) {
    return [
        ['landing', shots.landing], ['bump-stop', shots.bumpStop], ['shift', shots.shift],
        ...Object.entries(shots.impact).map(([m, r]) => [`hit-${m}`, r]),
    ];
}

export async function renderShots(preset, rate = RATE) {
    const shots = preset.shots ?? DEFAULT_SHOTS;
    const files = [];
    for (const [name, recipe] of shotList(shots)) {
        for (const [tag, strength] of [['hard', 1], ['soft', 0.35]]) {
            files.push({ name: `${name}-${tag}.wav`, data: wav(await renderShot(recipe, strength, shots, rate), rate) });
        }
    }
    return files;
}

// A whole recording through engine, tyres and one-shots, with one preset.
export async function renderDrive(data, preset, rate = RATE) {
    const { frames, step } = data;
    let { events } = data;
    const duration = frames.length * step;
    const ctx = new OfflineAudioContext(1, Math.ceil((duration + 0.5) * rate), rate);
    const road = preset.road ?? DEFAULT_ROAD;
    const shots = preset.shots ?? DEFAULT_SHOTS;
    const maker = new ShotMaker();
    const gearbox = new SoundGearbox();
    const heard = frames.map((f) => {
        const g = gearbox.fill(f, preset);
        if (gearbox.shifted) events = [...events, gearbox.shifted];
        return g;
    });
    const fire = [];
    for (const e of [...events].sort((a, b) => a.t - b.t)) {
        const shot = maker.shotFor(e, shots, e.t);
        if (shot) fire.push({ ...shot, at: e.t });
    }
    const engine = await Engine.create(ctx, preset);
    const tyres = await Road.create(ctx, road);
    const oneShots = await Shots.create(ctx, shots, fire);
    const extras = await Extras.create(ctx, preset);
    const master = new Master(ctx, withExtras(structuredClone(preset)).master);
    for (const node of [engine, tyres, oneShots, extras]) node.connect(master.input);
    master.output.connect(ctx.destination);
    heard.forEach((f, i) => {
        const t = i * step;
        engine.rpm.setValueAtTime(f.rpm ?? preset.idleRpm, t);
        engine.throttle.setValueAtTime(f.throttle ?? 0, t);
        for (const [name, value] of Object.entries(roadState(f, road))) tyres.node.parameters.get(name)?.setValueAtTime(value, t);
        extras.set(extrasState(f, preset.idleRpm), t);
    });
    return (await ctx.startRendering()).getChannelData(0);
}

export async function exportBundle(list, recording, active) {
    const presets = list.map((p) => withExtras(structuredClone(p)));
    const files = [{ name: 'sound/sounds.json', data: soundsJson(presets) }];
    for (const f of RUNTIME) files.push({ name: `sound/${f}`, data: await (await fetch(new URL(f, import.meta.url))).text() });
    for (const p of presets) {
        for (const f of await renderShots(p)) files.push({ name: `wav/${slug(p.name)}/${f.name}`, data: f.data });
    }
    if (recording) files.push({ name: `drive-${slug(active.name)}.wav`, data: wav(await renderDrive(recording, active)) });
    return zip(files);
}

export function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
