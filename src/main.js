import { Engine, processorFor } from './audio/Engine.js';
import { Road } from './audio/Road.js';
import { DEFAULT_ROAD, SURFACES, roadState, manualRoadState } from './road.js';
import { Shots } from './audio/Shots.js';
import { DEFAULT_SHOTS, ShotMaker } from './shots.js';
import { Recording, Live } from './sources.js';
import { sliders } from './ui/Sliders.js';
import { drawSpectrum } from './ui/Spectrum.js';
import { drawTimeline, seekOnClick } from './ui/Timeline.js';
import { EngineView } from './ui/EngineView.js';
import { Extras } from './audio/Extras.js';
import { Listener, ROOMS, SOUND_SPEED } from './audio/Listener.js';
import { Master } from './audio/Master.js';
import { withExtras, extrasState } from './extras.js';
import { SoundGearbox } from './gearbox.js';
import { exportBundle, renderDrive, wav, download, slug } from './export.js';

const $ = (id) => document.getElementById(id);

const files = await (await fetch('presets/index.json')).json();
const presets = await Promise.all(files.map(async (f) => (await fetch(`presets/${f}`)).json()));
let preset = withExtras(structuredClone(presets[0]));

const manual = { rpm: preset.idleRpm, throttle: 0, speed: 0, slide: 0, reverse: 0, surface: 'asphalt' };
const SIDE = 10;
const PASS = 200;
const listen = { from: 'car', room: 'open', spot: null, distance: 0, pitch: 1, passX: -PASS };
let mode = 'manual';
let recording = null;
let live = null;
let audio = null;     // { ctx, engine, master, analyser }
let muted = false;
const now = { rpm: preset.idleRpm, throttle: 0, gear: null, speed: 0, vehicle: null, note: '', road: null, surface: '-', extras: null, x: 0, y: 0, z: 0, heading: 0 };
const road = () => preset.road ?? DEFAULT_ROAD;
const shots = () => preset.shots ?? DEFAULT_SHOTS;
const maker = new ShotMaker();
let gearbox = new SoundGearbox();
const engineView = new EngineView(document.getElementById('engine'));
let lastShot = '-';
let compare = null;   // { a, b, on: 'a' | 'b' }: preset is always compare[on]

function applyPreset() {
    audio?.engine.setPreset(preset);
    audio?.road.setRoad(road());
    audio?.shots.setShots(shots());
    audio?.extras.setPreset(preset);
    audio?.mixer.set(preset.master);
}

function play(event, t) {
    const shot = maker.shotFor(event, shots(), t);
    if (!shot) return;
    engineView.event(event);
    lastShot = shot.label;
    audio?.shots.fire(shot);
}

function shotSliders() {
    const s = shots();
    const recipe = (title, r) => (Array.isArray(r) ? r.flatMap((layer) => recipe(`${title}, ${layer.name}`, layer)) : [
        title,
        { target: r, key: 'level', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: r, key: 'pitch', label: 'Pitch (Hz)', min: 30, max: 3000, step: 10 },
        { target: r, key: 'length', label: 'Length (ms)', min: 10, max: 1000, step: 5 },
        { target: r, key: 'noise', label: 'Noise', min: 0, max: 1, step: 0.05 },
        ...(r.from !== undefined ? [{ target: r, key: 'from', label: 'Plays above strength', min: 0, max: 0.95, step: 0.05 }] : []),
    ]);
    return [
        ...recipe('Sound: landing', s.landing),
        ...recipe('Sound: bump stop', s.bumpStop),
        ...recipe('Sound: shift', s.shift),
        ...Object.entries(s.impact).flatMap(([m, r]) => recipe(`Sound: hit ${m}`, r)),
        'Sounds: output',
        { target: s, key: 'tone', label: 'Tone (Hz)', min: 500, max: 16000, step: 100 },
        { target: s, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
    ];
}

function extrasSliders() {
    const p = preset;
    return [
        'Master (the whole mix, last)',
        { target: p.master, key: 'tone', label: 'Tone (rounds off above, Hz)', min: 800, max: 16000, step: 100 },
        { target: p.master, key: 'squash', label: 'Squash (evens out spikes)', min: 0, max: 1, step: 0.05 },
        { target: p.master, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
        'Turbo',
        { target: p.turbo, key: 'level', label: 'Whistle level', min: 0, max: 1, step: 0.05 },
        { target: p.turbo, key: 'spool', label: 'Spool time (s)', min: 0.1, max: 3, step: 0.05 },
        { target: p.turbo, key: 'boostRpm', label: 'Boost from (rpm)', min: 500, max: 8000, step: 100 },
        { target: p.turbo, key: 'minPitch', label: 'Pitch, no boost (Hz)', min: 100, max: 4000, step: 10 },
        { target: p.turbo, key: 'pitch', label: 'Pitch, full boost (Hz)', min: 500, max: 12000, step: 50 },
        { target: p.turbo, key: 'blowOff', label: 'Blow-off level', min: 0, max: 1, step: 0.05 },
        { target: p.turbo, key: 'blowOffLength', label: 'Blow-off length (ms)', min: 50, max: 1000, step: 10 },
        { target: p.turbo, key: 'flutter', label: 'Flutter (stu-tu-tu)', min: 0, max: 1, step: 0.05 },
        'Supercharger (whine with rpm)',
        { target: p.supercharger, key: 'level', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: p.supercharger, key: 'pitch', label: 'Pitch at redline (Hz)', min: 200, max: 8000, step: 50 },
        'Sound gearbox (vehicles without one)',
        { target: p.soundGears, key: 'gears', label: 'Gears', min: 1, max: 8, step: 1 },
        { target: p.soundGears, key: 'topSpeed', label: 'Top speed (m/s)', min: 2, max: 90, step: 0.5 },
        { target: p.soundGears, key: 'shiftTime', label: 'Shift time (s)', min: 0, max: 0.6, step: 0.01 },
        'Gear whine (with road speed)',
        { target: p.gearWhine, key: 'level', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: p.gearWhine, key: 'pitch', label: 'Pitch at 100 km/h (Hz)', min: 100, max: 4000, step: 10 },
        { target: p.gearWhine, key: 'reverse', label: 'Louder in reverse ×', min: 0, max: 4, step: 0.1 },
    ];
}

function roadSliders() {
    const r = road();
    return [
        'Tyres: squeal',
        { target: r.squeal, key: 'level', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: r.squeal, key: 'pitch', label: 'Pitch (Hz)', min: 200, max: 4000, step: 10 },
        { target: r.squeal, key: 'tone', label: 'Tone (0 all hiss, 1 all tone)', min: 0, max: 1, step: 0.05 },
        { target: r.squeal, key: 'warble', label: 'Judder (stick-slip)', min: 0, max: 1, step: 0.05 },
        { target: r.squeal, key: 'warbleRate', label: 'Judder rate (Hz)', min: 1, max: 60, step: 1 },
        { target: r.squeal, key: 'slipFull', label: 'Full squeal at slip (rad)', min: 0.02, max: 0.6, step: 0.01 },
        'Tyres: rolling and crunch',
        { target: r.roll, key: 'level', label: 'Rolling level', min: 0, max: 1, step: 0.05 },
        { target: r.roll, key: 'pitch', label: 'Rolling pitch ×', min: 0.1, max: 4, step: 0.05 },
        { target: r.crunch, key: 'level', label: 'Crunch level', min: 0, max: 1, step: 0.05 },
        { target: r.crunch, key: 'rate', label: 'Crunch rate', min: 0, max: 20, step: 0.5 },
        'Wind',
        { target: r.wind, key: 'level', label: 'Level', min: 0, max: 1, step: 0.05 },
        'Tyres and wind: output',
        { target: r, key: 'tone', label: 'Tone (Hz)', min: 500, max: 16000, step: 100 },
        { target: r, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
    ];
}

function chipSliders() {
    const p = preset, c = preset.chip;
    sliders($('sliders'), [
        'Engine',
        { target: p, key: 'idleRpm', label: 'Idle (rpm)', min: 400, max: 1500, step: 50 },
        { target: p, key: 'redline', label: 'Redline (rpm)', min: 3000, max: 12000, step: 100 },
        { target: c, key: 'pitch', label: 'Pitch × firing rate', min: 0.25, max: 4, step: 0.05 },
        { target: c, key: 'semitones', label: 'Snap to notes (0/1)', min: 0, max: 1, step: 1 },
        'Square (the tone)',
        { target: c, key: 'square', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: c, key: 'duty', label: 'Duty (thin ← → round)', min: 0, max: 0.99, step: 0.01 },
        { target: c, key: 'dutyLoad', label: 'Duty change with throttle', min: -1, max: 1, step: 0.05 },
        { target: c, key: 'offLoad', label: 'Off-throttle level', min: 0, max: 1, step: 0.05 },
        'Triangle (the rumble)',
        { target: c, key: 'triangle', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: c, key: 'triangleOctave', label: 'Pitch × tone', min: 0.25, max: 2, step: 0.25 },
        'Noise (the exhaust)',
        { target: c, key: 'noise', label: 'Level', min: 0, max: 1, step: 0.05 },
        { target: c, key: 'noisePitch', label: 'Pitch × tone', min: 1, max: 40, step: 1 },
        { target: c, key: 'noiseShort', label: 'Metallic (0/1)', min: 0, max: 1, step: 1 },
        { target: c, key: 'crackle', label: 'Crackle off throttle', min: 0, max: 1, step: 0.05 },
        { target: c, key: 'crackleLevel', label: 'Crackle level', min: 0, max: 1, step: 0.05 },
        'Chug (a beat per firing)',
        { target: c, key: 'chugDepth', label: 'Depth', min: 0, max: 1, step: 0.05 },
        { target: c, key: 'chugAttack', label: 'Attack (ms, softer above)', min: 0.5, max: 15, step: 0.5 },
        { target: c, key: 'chugDecay', label: 'Length (ms)', min: 1, max: 40, step: 1 },
        'Life',
        { target: c, key: 'wobble', label: 'Wobble', min: 0, max: 0.1, step: 0.005 },
        { target: c, key: 'vibrato', label: 'Vibrato depth', min: 0, max: 0.05, step: 0.001 },
        { target: c, key: 'vibratoRate', label: 'Vibrato rate (Hz)', min: 0, max: 20, step: 0.5 },
        'Chip',
        { target: c, key: 'bits', label: 'Bits', min: 2, max: 12, step: 1 },
        { target: c, key: 'sampleRate', label: 'Sample rate (Hz)', min: 2000, max: 44100, step: 100 },
        { target: c, key: 'tone', label: 'Tone (softens above, Hz)', min: 500, max: 16000, step: 100 },
        { target: p, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
        ...extrasSliders(),
        ...roadSliders(),
        ...shotSliders(),
    ], changed);
}

function thumpSliders() {
    const p = preset, t = preset.thump;
    sliders($('sliders'), [
        'Engine',
        { target: p, key: 'idleRpm', label: 'Idle (rpm)', min: 400, max: 1500, step: 50 },
        { target: p, key: 'redline', label: 'Redline (rpm)', min: 2000, max: 12000, step: 100 },
        'Thump (one per firing)',
        { target: t, key: 'pitchStart', label: 'Pitch at the start (Hz, brighter up)', min: 40, max: 1500, step: 10 },
        { target: t, key: 'pitchEnd', label: 'Pitch it falls to (Hz)', min: 20, max: 500, step: 5 },
        { target: t, key: 'sweep', label: 'Fall time (ms)', min: 0.5, max: 40, step: 0.5 },
        { target: t, key: 'decay', label: 'Length (ms)', min: 0.5, max: 40, step: 0.5 },
        { target: t, key: 'shape', label: 'Fullness (rounder ← → fuller)', min: 0.1, max: 6, step: 0.1 },
        { target: t, key: 'body', label: 'Body (the push, carries the beat)', min: 0, max: 2, step: 0.05 },
        { target: t, key: 'bodyLength', label: 'Body length (ms)', min: 1, max: 30, step: 0.5 },
        { target: t, key: 'click', label: 'Click on the attack', min: 0, max: 1, step: 0.05 },
        { target: t, key: 'clickTone', label: 'Click tone (Hz)', min: 200, max: 5000, step: 50 },
        { target: t, key: 'rpmPitch', label: 'Pitch up with rpm ×', min: 0, max: 2, step: 0.05 },
        { target: t, key: 'bite', label: 'Pitch up with throttle ×', min: 0, max: 1, step: 0.05 },
        'Life',
        { target: t, key: 'jitter', label: 'Jitter per firing', min: 0, max: 0.1, step: 0.005 },
        { target: t, key: 'lope', label: 'Extra jitter at idle (lope)', min: 0, max: 0.3, step: 0.01 },
        { target: t, key: 'bankDetune', label: 'Second bank pitch +', min: 0, max: 0.3, step: 0.01 },
        'Exhaust pipe',
        { target: t.pipe, key: 'length', label: 'Length (m)', min: 0.3, max: 5, step: 0.05 },
        { target: t.pipe, key: 'bankOffset', label: 'Second bank longer by (m)', min: 0, max: 1, step: 0.05 },
        { target: t.pipe, key: 'feedback', label: 'Resonance', min: 0, max: 0.9, step: 0.01 },
        { target: t.pipe, key: 'damping', label: 'Damping', min: 0, max: 0.95, step: 0.01 },
        'Intake and mechanics',
        { target: t.intake, key: 'level', label: 'Intake roar (with throttle)', min: 0, max: 1, step: 0.01 },
        { target: t.intake, key: 'tone', label: 'Intake tone (Hz)', min: 100, max: 3000, step: 10 },
        { target: t.mechanical, key: 'level', label: 'Mechanical ticking', min: 0, max: 0.5, step: 0.01 },
        { target: t.mechanical, key: 'tone', label: 'Ticking tone (Hz)', min: 200, max: 4000, step: 50 },
        'Load',
        { target: t, key: 'offLoad', label: 'Off-throttle level', min: 0, max: 1, step: 0.05 },
        { target: t, key: 'idleLevel', label: 'Idle level', min: 0, max: 1, step: 0.05 },
        { target: t, key: 'offTone', label: 'Off-throttle brightness', min: 0.1, max: 1, step: 0.05 },
        { target: t, key: 'burble', label: 'Burble off throttle', min: 0, max: 1, step: 0.05 },
        'Colour',
        { target: t, key: 'grit', label: 'Grit', min: 0, max: 2, step: 0.05 },
        { target: t, key: 'gritLoad', label: 'More grit with throttle', min: 0, max: 2, step: 0.05 },
        { target: t, key: 'presence', label: 'Presence lift', min: 0, max: 2, step: 0.05 },
        { target: t, key: 'presenceTone', label: 'Presence at (Hz)', min: 300, max: 3000, step: 10 },
        { target: t, key: 'tone', label: 'Tone (rolls off above, Hz)', min: 500, max: 8000, step: 50 },
        { target: p, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
        ...extrasSliders(),
        ...roadSliders(),
        ...shotSliders(),
    ], changed);
}

function presetSliders() {
    if (preset.style === 'thump') return thumpSliders();
    if (preset.style === 'chip') return chipSliders();
    const p = preset;
    sliders($('sliders'), [
        'Engine',
        { target: p, key: 'idleRpm', label: 'Idle (rpm)', min: 400, max: 1500, step: 50 },
        { target: p, key: 'redline', label: 'Redline (rpm)', min: 3000, max: 12000, step: 100 },
        'Pulses (one per firing)',
        { target: p.pulse, key: 'pitch', label: 'Pitch (Hz)', min: 40, max: 1000, step: 5 },
        { target: p.pulse, key: 'decay', label: 'Decay (ms)', min: 0.3, max: 10, step: 0.1 },
        { target: p.pulse, key: 'noise', label: 'Noise', min: 0, max: 1, step: 0.05 },
        { target: p.pulse, key: 'bite', label: 'Bite (pitch up with throttle)', min: 0, max: 2, step: 0.05 },
        { target: p.pulse, key: 'offLoad', label: 'Off-throttle strength', min: 0, max: 1, step: 0.05 },
        { target: p.pulse, key: 'variation', label: 'Cylinder variation', min: 0, max: 0.5, step: 0.01 },
        { target: p.pulse, key: 'jitter', label: 'Jitter', min: 0, max: 0.5, step: 0.01 },
        { target: p.pulse, key: 'lope', label: 'Lope (lumpy idle)', min: 0, max: 2, step: 0.05 },
        'Exhaust',
        { target: p.pipe, key: 'length', label: 'Pipe length (m)', min: 0.2, max: 4, step: 0.05 },
        { target: p.pipe, key: 'bankOffset', label: 'Second bank longer by (m)', min: 0, max: 1.5, step: 0.05 },
        { target: p.pipe, key: 'reflection', label: 'Pipe resonance', min: 0, max: 0.95, step: 0.01 },
        { target: p.pipe, key: 'damping', label: 'Pipe damping', min: 0, max: 0.95, step: 0.01 },
        { target: p.muffler, key: 'cutoff', label: 'Muffler (Hz)', min: 100, max: 5000, step: 10 },
        { target: p.muffler, key: 'open', label: 'Opens with throttle ×', min: 0, max: 5, step: 0.1 },
        { target: p, key: 'crackle', label: 'Crackle off throttle', min: 0, max: 1, step: 0.05 },
        'Intake',
        { target: p.intake, key: 'level', label: 'Level', min: 0, max: 1, step: 0.01 },
        { target: p.intake, key: 'pitch', label: 'Pitch (Hz)', min: 100, max: 3000, step: 10 },
        'Output',
        { target: p, key: 'drive', label: 'Drive (saturation)', min: 0.1, max: 8, step: 0.1 },
        { target: p, key: 'volume', label: 'Volume', min: 0, max: 2, step: 0.05 },
        ...extrasSliders(),
        ...roadSliders(),
        ...shotSliders(),
    ], changed);
}

function manualSliders() {
    sliders($('manual'), [
        { target: manual, key: 'rpm', label: 'rpm', min: 0, max: preset.redline, step: 10 },
        { target: manual, key: 'throttle', label: 'Throttle', min: 0, max: 1, step: 0.01 },
        { target: manual, key: 'speed', label: 'Speed (km/h)', min: 0, max: 200, step: 1 },
        { target: manual, key: 'slide', label: 'Sliding', min: 0, max: 1, step: 0.01 },
        { target: manual, key: 'reverse', label: 'Reverse (0/1)', min: 0, max: 1, step: 1 },
    ]);
    const surface = document.createElement('select');
    surface.append(...SURFACES.map((s) => new Option(s, s)));
    surface.value = manual.surface;
    surface.addEventListener('change', () => { manual.surface = surface.value; });
    $('manual').append(surface);
}

function choosePreset(p) {
    compare = null;
    preset = withExtras(structuredClone(p));
    gearbox = new SoundGearbox();
    $('presets').value = p.name;
    manual.rpm = Math.max(manual.rpm, preset.idleRpm);
    presetSliders();
    manualSliders();
    if (audio && audio.engine.processor !== processorFor(preset)) swapEngine();
    applyPreset();
    drawCompare();
}

function pin() {
    compare = { a: structuredClone(preset), b: preset, on: 'b' };
    drawCompare();
}

function flip() {
    if (!compare) return;
    compare.on = compare.on === 'a' ? 'b' : 'a';
    preset = compare[compare.on];
    presetSliders();
    manualSliders();
    if (audio && audio.engine.processor !== processorFor(preset)) swapEngine();
    applyPreset();
    drawCompare();
}

function differences(a, b, path = '') {
    if (typeof a === 'object' && a && typeof b === 'object' && b && !Array.isArray(a)) {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        return [...keys].flatMap((k) => differences(a[k], b[k], path ? `${path}.${k}` : k));
    }
    return JSON.stringify(a) === JSON.stringify(b) ? [] : [`${path}  ${JSON.stringify(a)} → ${JSON.stringify(b)}`];
}

function drawCompare() {
    $('flip').disabled = !compare;
    $('flip').textContent = compare ? `Playing ${compare.on.toUpperCase()}` : 'A/B';
    $('flip').classList.toggle('on', compare?.on === 'a');
    if (!compare) { $('diff').textContent = 'Pin a copy as A, then change sliders: B is your edit, the B key flips.'; return; }
    const d = differences(compare.a, compare.b);
    $('diff').textContent = d.length ? `A → B:\n${d.slice(0, 12).join('\n')}${d.length > 12 ? `\n…and ${d.length - 12} more` : ''}` : 'A and B are the same so far';
}

function changed() {
    applyPreset();
    if (compare) drawCompare();
}

async function swapEngine() {
    const old = audio.engine;
    audio.engine = await Engine.create(audio.ctx, preset);
    audio.engine.connect(audio.master);
    old.disconnect();
}

function fillPresetList() {
    $('presets').replaceChildren(...presets.map((p) => new Option(p.name, p.name)));
    $('presets').value = preset.name;
}

// A recording or live drive switches to the preset made for its vehicle.
function followVehicle(name) {
    if (!name || name === now.vehicle) return;
    now.vehicle = name;
    const match = presets.find((p) => p.vehicle === name);
    if (match && match.name !== preset.name) choosePreset(match);
}

async function startAudio() {
    if (audio) {
        if (audio.ctx.state === 'running') await audio.ctx.suspend();
        else await audio.ctx.resume();
        $('start').textContent = audio.ctx.state === 'running' ? 'Pause audio' : 'Resume audio';
        $('start').classList.toggle('on', audio.ctx.state === 'running');
        return;
    }
    const ctx = new AudioContext();
    const engine = await Engine.create(ctx, preset);
    const master = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = 0.6;
    const tyres = await Road.create(ctx, road());
    const oneShots = await Shots.create(ctx, shots());
    const extras = await Extras.create(ctx, preset);
    const listener = await Listener.create(ctx, listen.room);
    const mixer = new Master(ctx, preset.master);
    engine.connect(master).connect(mixer.input);
    mixer.output.connect(listener.node).connect(analyser).connect(ctx.destination);
    tyres.connect(master);
    oneShots.connect(master);
    extras.connect(master);
    master.gain.value = muted ? 0 : 1;
    audio = { ctx, engine, road: tyres, shots: oneShots, extras, listener, master, mixer, analyser };
    $('start').textContent = 'Pause audio';
    $('start').classList.add('on');
}

function setMode(next) {
    mode = next;
    for (const id of ['manual', 'recording', 'live']) $(id).hidden = id !== mode;
    if (mode === 'live' && !live) live = new Live();
    if (mode !== 'live' && live) { live.close(); live = null; }
    now.vehicle = null;
}

function read(raw, idle) {
    if (!raw) return null;
    const frame = gearbox.fill(raw, preset);
    if (gearbox.shifted) play(gearbox.shifted, gearbox.shifted.t);
    return {
        road: roadState(frame, road()),
        surface: frame.wheels?.find((w) => w.touching)?.surface ?? (frame.airborne ? 'in the air' : '-'),
        rpm: frame.rpm ?? idle,
        throttle: frame.throttle ?? 0,
        gear: frame.gear ?? null,
        speed: frame.speed ?? 0,
        extras: extrasState(frame, idle),
        x: frame.x ?? 0, y: frame.y ?? 0, z: frame.z ?? 0, heading: frame.heading ?? 0,
        note: raw.rpm === undefined ? 'no gearbox in this vehicle: rpm from the sound gearbox' : '',
    };
}

function tick(dt) {
    let state = null;
    if (mode === 'manual') {
        state = {
            rpm: manual.rpm, throttle: manual.throttle, gear: null, speed: manual.speed / 3.6, note: '',
            road: manualRoadState(manual, road()), surface: manual.surface,
            extras: { rpm: manual.rpm, throttle: manual.throttle, speed: manual.speed / 3.6, reverse: manual.reverse },
        };
    } else if (mode === 'recording' && recording) {
        const from = recording.t;
        recording.advance(dt);
        for (const e of recording.passed(from, recording.t)) play(e, e.t);
        followVehicle(recording.vehicleAt(recording.t));
        state = read(recording.frame, preset.idleRpm);
    } else if (mode === 'live' && live) {
        for (const e of live.events.splice(0)) play(e, e.t);
        followVehicle(live.vehicle);
        state = read(live.frame, preset.idleRpm) ?? { rpm: preset.idleRpm, throttle: 0, gear: null, speed: 0, note: 'waiting for the playground (press O there)' };
    }
    if (state) Object.assign(now, state);
    audio?.engine.set(now.rpm, now.throttle);
    if (now.road) audio?.road.set(now.road);
    if (now.extras) audio?.extras.set(now.extras);
    hear(dt);
}

function standHere() {
    const side = { x: -Math.sin(now.heading), y: Math.cos(now.heading) };
    listen.spot = { x: now.x + side.x * SIDE, y: now.y + side.y * SIDE, z: 1.5 };
    listen.passX = -PASS;
}

// Manual mode has no positions: trackside, a car passes at the speed slider, SIDE metres away.
function hear(dt) {
    let d = 0;
    if (listen.from === 'chase') d = 8;
    if (listen.from === 'trackside') {
        if (mode === 'manual') {
            listen.passX += manual.speed / 3.6 * dt;
            if (listen.passX > PASS) listen.passX = -PASS;
            d = Math.hypot(listen.passX, SIDE);
        } else {
            if (!listen.spot) standHere();
            d = Math.hypot(now.x - listen.spot.x, now.y - listen.spot.y, now.z - listen.spot.z);
        }
    }
    const closing = dt > 0 && Math.abs(d - listen.distance) < 30 ? (d - listen.distance) / dt : 0;
    listen.pitch += (SOUND_SPEED / (SOUND_SPEED + closing) - listen.pitch) * Math.min(1, dt * 10);
    listen.distance = d;
    audio?.listener.set(d);
}

function drawReadout() {
    const firing = now.rpm / 120 * preset.firing.length;
    $('readout').textContent = [
        `audio     ${audio ? audio.ctx.state : 'press Start audio'}${muted ? '  MUTED' : ''}`,
        `preset    ${preset.name}${compare ? `  (${compare.on.toUpperCase()})` : ''}`,
        `vehicle   ${now.vehicle ?? '-'}`,
        `rpm       ${Math.round(now.rpm)}`,
        `throttle  ${(now.throttle * 100).toFixed(0)}%`,
        `gear      ${now.gear === null ? '-' : now.gear < 0 ? 'R' : now.gear}`,
        `speed     ${(now.speed * 3.6).toFixed(0)} km/h`,
        `firing    ${firing.toFixed(0)} Hz (${preset.firing.length} cyl)`,
        `surface   ${now.surface}`,
        `squeal    ${now.road ? (now.road.squeal * 100).toFixed(0) : 0}%`,
        `last      ${lastShot}`,
        `boost     ${preset.turbo.level > 0 || preset.turbo.blowOff > 0 ? `${Math.round((audio?.extras.boost ?? 0) * 100)}%` : '-'}`,
        `listener  ${listen.from === 'car' ? 'in the car' : `${listen.from} ${listen.distance.toFixed(0)} m, pitch ×${listen.pitch.toFixed(3)}`}${listen.room === 'open' ? '' : `, ${listen.room}`}`,
        ...(mode === 'live' && live ? [`live      ${live.frames} frames`] : []),
        ...(now.note ? [now.note] : []),
    ].join('\n');
}

let last = performance.now();
function frame(time) {
    const dt = Math.min(0.1, (time - last) / 1000);
    last = time;
    tick(dt);
    drawReadout();
    engineView.draw(dt, { now, preset, boost: audio?.extras.boost ?? 0, blowOff: audio?.extras.blowOff ?? false });
    const firing = now.rpm / 120 * preset.firing.length;
    drawSpectrum($('spectrum'), audio?.analyser, [
        { f: firing, color: '#ffa300', label: 'firing' },
        { f: firing / 2, color: '#ff77a8', label: '½' },
    ]);
    drawTimeline($('timeline'), mode === 'recording' ? recording : null, preset.redline, (f) => roadState(f, road()).squeal);
    $('play').textContent = recording?.playing ? 'Pause' : 'Play';
    requestAnimationFrame(frame);
}

$('start').addEventListener('click', startAudio);
for (const radio of document.querySelectorAll('input[name=mode]')) radio.addEventListener('change', () => setMode(radio.value));
$('presets').addEventListener('change', () => choosePreset(presets.find((p) => p.name === $('presets').value)));
$('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file) return;
    try {
        recording = new Recording(JSON.parse(await file.text()));
        maker.reset();
        recording.loop = $('loop').checked;
        recording.playing = true;
        now.vehicle = null;
    } catch (e) {
        alert(`${file.name}: ${e.message}`);
    }
});
$('play').addEventListener('click', () => { if (recording) recording.playing = !recording.playing; });
$('loop').addEventListener('change', () => { if (recording) recording.loop = $('loop').checked; });
$('save').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(preset, null, 4)], { type: 'application/json' }));
    a.download = `${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
});
$('load').addEventListener('change', async () => {
    const file = $('load').files[0];
    if (!file) return;
    const p = JSON.parse(await file.text());
    const i = presets.findIndex((q) => q.name === p.name);
    if (i >= 0) presets[i] = p; else presets.push(p);
    fillPresetList();
    choosePreset(p);
});
window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    if (e.code === 'Space' && recording) { recording.playing = !recording.playing; e.preventDefault(); }
    if (e.code === 'KeyB') flip();
    if (e.code === 'KeyM') {
        muted = !muted;
        if (audio) audio.master.gain.value = muted ? 0 : 1;
    }
});
$('pin').addEventListener('click', pin);
$('from').addEventListener('change', () => { listen.from = $('from').value; listen.spot = null; listen.passX = -PASS; });
$('room').replaceChildren(...Object.keys(ROOMS).map((r) => new Option(r, r)));
$('room').addEventListener('change', () => { listen.room = $('room').value; audio?.listener.setRoom(listen.room); });
$('here').addEventListener('click', standHere);
$('flip').addEventListener('click', flip);

async function busy(button, work) {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Rendering…';
    try { await work(); } catch (e) { alert(e.message); } finally { button.disabled = false; button.textContent = label; }
}
$('export').addEventListener('click', () => busy($('export'), async () => {
    const list = presets.map((p) => (p.name === preset.name ? preset : p));
    download(await exportBundle(list, mode === 'recording' ? recording?.data : null, preset), 'sounds.zip');
}));
$('render').addEventListener('click', () => busy($('render'), async () => {
    if (!recording) throw new Error('Load a recording first');
    download(new Blob([wav(await renderDrive(recording.data, preset))], { type: 'audio/wav' }), `drive-${slug(preset.name)}.wav`);
}));
seekOnClick($('timeline'), () => (mode === 'recording' ? recording : null));
const TESTS = {
    landing: { type: 'landing', speed: 6 }, 'bump stop': { type: 'bumpStop' }, shift: { type: 'shift', from: 2, to: 3 },
    crate: { type: 'impact', against: 'crate', closing: 8 }, barrel: { type: 'impact', against: 'barrel', closing: 8 },
    rock: { type: 'impact', against: 'rock', closing: 8 }, cone: { type: 'impact', against: 'cone', closing: 8 },
    'car bump': { type: 'impact', against: 'car', closing: 4 },
    'car hit': { type: 'impact', against: 'car', closing: 12 },
    'car crash': { type: 'impact', against: 'car', closing: 25 },
};
for (const [label, event] of Object.entries(TESTS)) {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', () => { maker.reset(); play(event, 0); });
    $('test').append(button);
}

fillPresetList();
presetSliders();
manualSliders();
drawCompare();
requestAnimationFrame(frame);

window.editor = {
    get preset() { return preset; }, get audio() { return audio; }, get now() { return now; },
    presets, startAudio, setMode, choosePreset, pin, flip, listen, get compare() { return compare; },
    loadRecording(data) { recording = new Recording(data); recording.playing = true; now.vehicle = null; maker.reset(); },
    get lastShot() { return lastShot; },
};
