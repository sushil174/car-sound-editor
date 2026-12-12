const C = {
    black: '#000000', navy: '#1d2b53', purple: '#7e2553', green: '#008751', brown: '#ab5236', dark: '#5f574f',
    grey: '#c2c3c7', white: '#fff1e8', red: '#ff004d', orange: '#ffa300', yellow: '#ffec27', lime: '#00e436',
    blue: '#29adff', lavender: '#83769c', pink: '#ff77a8', peach: '#ffccaa',
};
const SURFACE_COLORS = {
    asphalt: '#5f574f', dirt: '#ab5236', grass: '#008751', sand: '#ffccaa', mud: '#5a3a22', bog: '#3b2716',
    ice: '#c8e8ff', rock: '#83769c', scree: '#c2a383', water: '#1d6fbf',
};
const DEG = Math.PI / 180;
const CRANK_Y = 15, R = 1, ROD = 3, LINER = 2.2, BANK_ANGLE = 20;

export class EngineView {
    constructor(canvas) {
        this.canvas = canvas;
        this.crank = 0;
        this.wheel = 0;
        this.shaft = 0;
        this.puffs = [];
        this.smoke = [];
        this.air = [];
        this.bits = [];
        this.prevPhase = [];
        this.bounce = 0;
        this.shake = 0;
        this.jolt = 0;
        this.gearFlash = 0;
        this.pop = 0;
        this.turbo = 0;
        this.blower = 0;
        this.gears = 0;
        this.vents = [];
        this.wasBlowing = false;
    }

    event(e) {
        if (e.type === 'landing') this.bounce = Math.min(1.5, 0.3 + (e.speed ?? 4) / 6);
        if (e.type === 'impact' || e.type === 'rollover') this.shake = Math.min(1.2, 0.2 + (e.closing ?? 8) / 12);
        if (e.type === 'bumpStop') this.bounce = Math.max(this.bounce, 0.3);
        if (e.type === 'shift') this.gearFlash = 0.4;
    }

    draw(dt, { now, preset, boost = 0, blowOff = false }) {
        const canvas = this.canvas;
        const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
        const c = canvas.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.fillStyle = C.black;
        c.fillRect(0, 0, w, h);
        const u = Math.max(4, Math.floor(Math.min(w / 40, h / 24)));
        const ox = Math.floor((w - 40 * u) / 2), oy = Math.floor((h - 24 * u) / 2);

        const rpm = now.rpm, th = now.throttle, speed = now.speed ?? 0;
        const redline = preset.redline;
        const realRevs = rpm / 60;
        const shownRevs = 0.3 + 3.2 * Math.min(1, rpm / redline);
        this.crank = (this.crank + shownRevs * 360 * dt) % 720;

        this.bounce *= Math.exp(-dt * 6);
        this.shake *= Math.exp(-dt * 8);
        this.jolt *= Math.exp(-dt * 30);
        this.gearFlash = Math.max(0, this.gearFlash - dt);
        this.pop = Math.max(0, this.pop - dt);
        const shakeX = (Math.random() - 0.5) * (this.shake + this.jolt) * 0.6;
        const shakeY = -Math.abs(Math.sin(performance.now() / 60)) * this.bounce + (Math.random() - 0.5) * this.jolt * 0.3;

        c.save();
        c.translate(ox, oy);
        c.scale(u, u);
        c.lineWidth = 1 / u;
        c.font = `${11 / u}px monospace`;
        this.road = now.road;

        this.#ground(c, now, dt, speed);
        c.save();
        c.translate(shakeX, shakeY);
        const layout = this.#layout(preset);
        const offLoad = preset.thump?.offLoad ?? preset.chip?.offLoad ?? preset.pulse?.offLoad ?? 0.3;
        const load = offLoad + (1 - offLoad) * th;
        this.#intake(c, th, rpm, redline, dt, layout);
        if (preset.turbo?.level > 0 || preset.turbo?.blowOff > 0) this.#turbo(c, layout, boost, blowOff, dt);
        if (preset.supercharger?.level > 0) this.#blower(c, layout, rpm, redline, shownRevs, dt);
        this.#exhaust(c, layout, preset, load, dt, th, rpm);
        this.#block(c, layout);
        this.#cylinders(c, layout, preset, load, th);
        this.#crankshaft(c, layout);
        c.restore();
        this.#driveline(c, speed, dt, now, preset);
        this.#tach(c, now, preset);
        c.restore();

        c.fillStyle = C.grey;
        c.font = '11px monospace';
        c.fillText(`crank shown slowed down: ×1/${Math.max(1, Math.round(realRevs / shownRevs))}   (${realRevs.toFixed(0)} turns a second)`, 8, h - 8);
    }

    #layout(preset) {
        const banks = new Set(preset.firing.map((f) => f[1])).size;
        const perBank = Math.ceil(preset.firing.length / banks);
        const spacing = Math.min(4, 15 / perBank);
        const start = 14.5 - spacing * perBank / 2;
        const counts = [0, 0];
        let cylinderIndex = 0;
        const cylinders = preset.firing.map(([angle, bank]) => {
            const k = counts[bank]++;
            const tilt = banks === 2 ? (bank === 0 ? -BANK_ANGLE : BANK_ANGLE) : 0;
            return { angle, bank, x: start + spacing * (k + 0.5) + (banks === 2 ? (bank === 0 ? -0.5 : 0.5) : 0), tilt, index: cylinderIndex++ };
        });
        return { banks, cylinders, left: start - 1, right: start + spacing * perBank + 1 };
    }

    #headOf(cyl) {
        const reach = ROD + R + LINER;
        return { x: cyl.x + Math.sin(cyl.tilt * DEG) * reach, y: CRANK_Y - Math.cos(cyl.tilt * DEG) * reach };
    }

    #block(c, { left, right }) {
        c.fillStyle = C.navy;
        c.fillRect(left, CRANK_Y - 2, right - left, 4);
        c.fillStyle = C.dark;
        c.fillRect(left + 0.5, CRANK_Y + 1.5, right - left - 1, 2);
        c.fillStyle = C.grey;
        c.fillText('oil pan', left + 0.8, CRANK_Y + 3);
    }

    #cylinders(c, { cylinders, banks }, preset, load, th) {
        const ordered = [...cylinders].sort((a, b) => a.bank - b.bank);
        ordered.forEach((cyl) => {
            const i = cyl.index;
            const back = banks === 2 && cyl.bank === 0;
            const phase = ((this.crank - cyl.angle) % 720 + 720) % 720;
            const prev = this.prevPhase[i] ?? phase;
            if (prev < 180 && phase >= 180) this.#emit(cyl, load);
            if (prev > 600 && phase < 120) this.jolt = Math.max(this.jolt, (preset.chip?.chugDepth ?? 0.4) * load * 0.8);
            this.prevPhase[i] = phase;

            const theta = phase * DEG;
            const pin = R * Math.cos(theta) + Math.sqrt(ROD * ROD - (R * Math.sin(theta)) ** 2);
            c.save();
            c.translate(cyl.x, CRANK_Y);
            c.rotate(cyl.tilt * DEG);
            c.globalAlpha = back ? 0.6 : 1;
            c.fillStyle = C.lavender;
            c.fillRect(-0.9, -(ROD + R + LINER), 1.8, LINER + 2 * R);
            const top = -(ROD + R + LINER) + 0.2;
            c.fillStyle = chamberColor(phase, load);
            c.fillRect(-0.7, top, 1.4, -pin - 0.9 - top);
            if (phase < 20) {
                c.fillStyle = C.yellow;
                c.fillRect(-0.25, top - 0.1, 0.5, 0.5);
            }
            c.fillStyle = C.grey;
            c.fillRect(-0.7, -pin - 0.9, 1.4, 1);
            c.strokeStyle = C.white;
            c.lineWidth = 0.3;
            c.beginPath();
            c.moveTo(0, -pin);
            c.lineTo(R * Math.sin(theta), -R * Math.cos(theta));
            c.stroke();
            c.fillStyle = C.dark;
            c.fillRect(-1, -(ROD + R + LINER) - 0.6, 2, 0.6);
            c.globalAlpha = 1;
            c.restore();
        });
    }

    #crankshaft(c, { cylinders, left, right }) {
        c.fillStyle = C.dark;
        c.fillRect(left, CRANK_Y - 0.25, right - left, 0.5);
        for (const cyl of cylinders) {
            const phase = ((this.crank - cyl.angle) % 720 + 720) % 720;
            const t = phase * DEG + cyl.tilt * DEG;
            c.fillStyle = C.grey;
            c.beginPath();
            c.arc(cyl.x, CRANK_Y, R * 0.9, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = C.red;
            c.fillRect(cyl.x + R * Math.sin(t) - 0.25, CRANK_Y - R * Math.cos(t) - 0.25, 0.5, 0.5);
        }
        c.fillStyle = C.grey;
        c.fillText(`crankshaft, ${cylinders.length} cylinder${cylinders.length === 1 ? '' : 's'}`, left, CRANK_Y + 5.3);
    }

    #pipeEnds(preset) {
        const pipe = preset.pipe ?? preset.thump?.pipe;
        const length = pipe?.length ?? 1.6;
        const offset = pipe?.bankOffset ?? 0;
        const toUnits = (m) => Math.min(9, 2 + m * 2.5);
        return [toUnits(length), toUnits(length + offset)];
    }

    #exhaust(c, layout, preset, load, dt, th, rpm) {
        const ends = this.#pipeEnds(preset);
        const cutoff = preset.muffler?.cutoff ?? preset.thump?.tone ?? preset.chip?.tone ?? 1000;
        const mufflerH = Math.min(3, 1 + 800 / cutoff);
        for (let b = 0; b < layout.banks; b++) {
            const y = 2 + b * 1.4;
            const end = layout.right + ends[b];
            c.fillStyle = C.dark;
            for (const cyl of layout.cylinders.filter((q) => q.bank === b)) {
                const head = this.#headOf(cyl);
                c.fillRect(head.x - 0.2, y, 0.4, head.y - y - 0.6);
            }
            c.fillRect(layout.left, y - 0.3, end - layout.left, 0.6);
            c.fillStyle = C.purple;
            c.fillRect(end, y - mufflerH / 2, 2.5, mufflerH);
            c.fillStyle = C.dark;
            c.fillRect(end + 2.5, y - 0.2, 1.2, 0.4);
            c.fillStyle = C.grey;
            const pipe = preset.pipe ?? preset.thump?.pipe;
            if (b === 0) c.fillText(`exhaust ${pipe ? pipe.length.toFixed(1) + ' m' : ''}`, layout.right + 0.2, y - 0.6);
            else if (pipe) c.fillText(`bank 2 +${pipe.bankOffset.toFixed(1)} m`, layout.right + 0.2, y - 0.6);
            if (b === 0) c.fillText(preset.muffler ? `muffler ${Math.round(cutoff)} Hz` : `tone ${Math.round(cutoff)} Hz`, end - 0.5, y - mufflerH / 2 - 0.3);
        }

        for (let i = this.puffs.length - 1; i >= 0; i--) {
            const p = this.puffs[i];
            const y = 2 + p.bank * 1.4;
            const end = layout.right + ends[p.bank] + 3.7;
            p.x += dt * 14;
            if (p.x >= end) {
                this.puffs.splice(i, 1);
                this.smoke.push({ x: end, y, r: 0.3 * p.size, life: 1, size: p.size });
                const crackle = preset.thump?.burble ?? preset.chip?.crackle ?? preset.crackle ?? 0;
                if (th < 0.05 && rpm > 3500 && Math.random() < crackle * 0.3) this.pop = 0.08;
                continue;
            }
            c.fillStyle = C.orange;
            c.fillRect(p.x - 0.2, y - 0.2, 0.4, 0.4);
        }
        for (let i = this.smoke.length - 1; i >= 0; i--) {
            const s = this.smoke[i];
            s.life -= dt * 1.2;
            if (s.life <= 0) { this.smoke.splice(i, 1); continue; }
            s.x += dt * 2;
            s.y -= dt * 1.5;
            s.r += dt * 1.2 * s.size;
            c.globalAlpha = s.life * 0.6;
            c.fillStyle = C.grey;
            c.beginPath();
            c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
        }
        if (this.pop > 0) {
            const end = layout.right + ends[0] + 3.7;
            c.fillStyle = C.orange;
            c.beginPath();
            c.arc(end + 0.5, 2, 0.9, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = C.yellow;
            c.fillRect(end + 0.2, 1.7, 0.6, 0.6);
        }
    }

    #emit(cyl, load) {
        const head = this.#headOf(cyl);
        if (this.puffs.length < 60) this.puffs.push({ x: head.x, bank: cyl.bank, size: 0.4 + load });
    }

    #intake(c, th, rpm, redline, dt, layout) {
        c.fillStyle = C.dark;
        if (layout.left > 6.5) c.fillRect(6.5, 7.6, layout.left - 6.5, 0.8);
        c.fillStyle = C.navy;
        c.fillRect(0.5, 6, 3.5, 4);
        c.fillStyle = C.dark;
        c.fillRect(4, 7.5, 2.5, 1);
        c.save();
        c.translate(5.2, 8);
        c.rotate(-(1 - th) * 80 * DEG);
        c.fillStyle = C.white;
        c.fillRect(-0.1, -0.5, 0.2, 1);
        c.restore();
        c.fillStyle = C.grey;
        c.fillText('air', 1.3, 8.3);
        c.fillText(`throttle ${Math.round(th * 100)}%`, 0.5, 11.2);

        if (Math.random() < th * (0.2 + rpm / redline) * dt * 40) this.air.push({ x: 0.8, y: 7 + Math.random() * 2 });
        c.fillStyle = C.blue;
        for (let i = this.air.length - 1; i >= 0; i--) {
            const a = this.air[i];
            a.x += dt * (3 + 6 * th);
            if (a.x > 3.9) a.y += (8 - a.y) * 0.3;
            if (a.x > 6.5) { this.air.splice(i, 1); continue; }
            c.fillRect(a.x, a.y, 0.3, 0.3);
        }
    }

    #turbo(c, layout, boost, blowOff, dt) {
        const cx = 3.2, cy = 2.6, r = 1.3;
        c.fillStyle = C.dark;
        c.fillRect(cx + r - 0.2, 1.7, layout.left - cx - r + 0.2, 0.6);
        c.fillStyle = C.blue;
        c.fillRect(cx - 0.3, cy + r - 0.2, 0.6, 6 - cy - r + 0.2);
        c.fillStyle = C.purple;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
        this.turbo += (0.3 + 14 * boost) * dt * Math.PI * 2;
        c.strokeStyle = boost > 0.6 ? C.orange : C.grey;
        c.lineWidth = 0.2;
        for (let k = 0; k < 6; k++) {
            const a = this.turbo + k * Math.PI / 3;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(a) * (r - 0.3), cy + Math.sin(a) * (r - 0.3));
            c.stroke();
        }
        if (blowOff && !this.wasBlowing) {
            for (let k = 0; k < 8; k++) this.vents.push({ x: cx, y: cy - r, vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * 2, life: 0.6 });
        }
        this.wasBlowing = blowOff;
        c.fillStyle = C.white;
        for (let i = this.vents.length - 1; i >= 0; i--) {
            const v = this.vents[i];
            v.life -= dt;
            if (v.life <= 0) { this.vents.splice(i, 1); continue; }
            v.x += v.vx * dt; v.y += v.vy * dt;
            c.globalAlpha = v.life / 0.6;
            c.fillRect(v.x - 0.2, v.y - 0.2, 0.4, 0.4);
        }
        c.globalAlpha = 1;
        c.fillStyle = C.grey;
        c.fillText(`turbo ${Math.round(boost * 100)}%`, 0.3, 0.5);
        c.fillStyle = C.dark;
        c.fillRect(5, 0.15, 1.4, 0.4);
        c.fillStyle = boost > 0.6 ? C.orange : C.lime;
        c.fillRect(5, 0.15, 1.4 * boost, 0.4);
    }

    #blower(c, layout, rpm, redline, shownRevs, dt) {
        this.blower += shownRevs * 2.5 * dt * Math.PI * 2;
        c.strokeStyle = C.dark;
        c.lineWidth = 0.25;
        c.beginPath();
        c.moveTo(4.4, 13.4);
        c.lineTo(layout.left + 0.5, CRANK_Y);
        c.stroke();
        c.fillStyle = C.navy;
        c.fillRect(0.6, 12.2, 3.8, 2.4);
        for (const [x, dir] of [[1.6, 1], [3.4, -1]]) {
            c.save();
            c.translate(x, 13.4);
            c.rotate(this.blower * dir);
            c.fillStyle = C.grey;
            c.fillRect(-0.8, -0.25, 1.6, 0.5);
            c.fillRect(-0.25, -0.8, 0.5, 1.6);
            c.restore();
        }
        c.fillStyle = C.grey;
        c.fillText('blower', 0.6, 15.5);
    }

    #ground(c, now, dt, speed) {
        const surface = now.surface && SURFACE_COLORS[now.surface] ? now.surface : 'asphalt';
        c.fillStyle = SURFACE_COLORS[surface];
        c.fillRect(26, 22.3, 14, 1.7);
        c.fillStyle = C.grey;
        c.fillText(now.surface ?? '', 35.5, 23.6);
        const wind = Math.min(1, (speed / 30) ** 2);
        c.fillStyle = C.lavender;
        for (let i = 0; i < Math.round(wind * 8); i++) {
            const x = 40 - ((performance.now() / 1000 * (8 + speed) + i * 7.3) % 16);
            c.fillRect(x, 10 + (i * 3.7) % 9, 1.5, 0.15);
        }
    }

    #driveline(c, speed, dt, now, preset) {
        const rate = Math.min(14, speed / 0.35 / 6);
        this.wheel += rate * dt;
        this.shaft = (this.shaft + rate * dt * 0.8) % 1;
        c.fillStyle = C.dark;
        c.fillRect(26.8, CRANK_Y + 1.6, 4.2, 0.6);
        c.fillStyle = C.grey;
        for (let x = 26.8 + this.shaft; x < 31; x += 1) c.fillRect(x, CRANK_Y + 1.6, 0.2, 0.6);

        const reverse = (now.extras?.reverse ?? 0) > 0;
        this.gears += rate * dt * (reverse ? -1 : 1);
        const whine = (preset.gearWhine?.level ?? 0) * Math.min(1, speed / 8);
        c.fillStyle = C.navy;
        c.fillRect(23.3, CRANK_Y, 3.5, 3.4);
        for (const [x, r, teeth, dir] of [[24.4, 0.9, 10, 1], [25.95, 0.6, 7, -10 / 7]]) {
            c.fillStyle = C.grey;
            c.beginPath();
            c.arc(x, CRANK_Y + 1.7, r * 0.75, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = whine > 0.05 ? C.yellow : C.grey;
            c.globalAlpha = whine > 0.05 ? 0.4 + Math.min(0.6, whine * 3) : 1;
            for (let k = 0; k < teeth; k++) {
                const a = this.gears * dir + k * Math.PI * 2 / teeth;
                c.fillRect(x + Math.cos(a) * r - 0.12, CRANK_Y + 1.7 + Math.sin(a) * r - 0.12, 0.24, 0.24);
            }
            c.globalAlpha = 1;
        }
        c.fillStyle = C.grey;
        c.fillText(reverse ? 'gears  R' : 'gears', 23.3, CRANK_Y - 0.3);

        const cx = 33, cy = 19.3, r = 3;
        c.fillStyle = C.black;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = C.dark;
        c.lineWidth = 0.5;
        c.beginPath();
        c.arc(cx, cy, r - 0.3, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = C.grey;
        c.lineWidth = 0.3;
        for (let k = 0; k < 5; k++) {
            const a = this.wheel + k * Math.PI * 2 / 5;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1));
            c.stroke();
        }
        c.fillStyle = C.grey;
        c.fillRect(cx - 0.4, cy - 0.4, 0.8, 0.8);
        c.fillText(`${Math.round(speed * 3.6)} km/h`, cx - 1.6, cy - r - 0.5);

        const road = this.road ?? { squeal: 0, crunch: 0 };
        if (Math.random() < road.squeal * dt * 30) this.bits.push({ x: cx - 1, y: 22.2, vx: -3 - speed * 0.1, vy: -1.5, life: 1, color: C.white, r: 0.5 });
        if (Math.random() < road.crunch * Math.min(1, speed / 10) * dt * 30) this.bits.push({ x: cx - 1.5, y: 22.2, vx: -2 - Math.random() * 3, vy: -3 - Math.random() * 2, life: 0.6, color: C.brown, r: 0.15 });
        for (let i = this.bits.length - 1; i >= 0; i--) {
            const b = this.bits[i];
            b.life -= dt;
            if (b.life <= 0) { this.bits.splice(i, 1); continue; }
            b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 6 * dt * (b.r < 0.3 ? 1 : 0.1);
            if (b.r >= 0.3) b.r += dt;
            c.globalAlpha = Math.min(1, b.life);
            c.fillStyle = b.color;
            c.beginPath();
            c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
        }
        if (road.squeal > 0.05) {
            c.fillStyle = C.yellow;
            c.fillText('SQUEAL', cx + r + 0.3, cy + 1);
        }
    }

    #tach(c, now, preset) {
        const cx = 3.2, cy = 19.5, r = 2.8;
        const max = Math.ceil((preset.redline + 700) / 1000) * 1000;
        const angle = (rpm) => (-225 + 270 * Math.min(1, rpm / max)) * DEG;
        c.fillStyle = C.navy;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = C.red;
        c.lineWidth = 0.4;
        c.beginPath();
        c.arc(cx, cy, r - 0.4, angle(preset.redline), angle(max));
        c.stroke();
        c.fillStyle = C.grey;
        for (let k = 0; k <= max; k += 1000) {
            const a = angle(k);
            c.fillRect(cx + Math.cos(a) * (r - 0.6) - 0.1, cy + Math.sin(a) * (r - 0.6) - 0.1, 0.2, 0.2);
        }
        const a = angle(now.rpm);
        c.strokeStyle = C.orange;
        c.lineWidth = 0.25;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(a) * (r - 0.5), cy + Math.sin(a) * (r - 0.5));
        c.stroke();
        c.fillStyle = this.gearFlash > 0 ? C.yellow : C.white;
        c.fillText(now.gear === null ? '-' : now.gear < 0 ? 'R' : String(now.gear), cx - 0.3, cy + 2);
        c.fillStyle = C.grey;
        c.fillText(`${Math.round(now.rpm)} rpm`, cx - 2, cy + r + 1);
    }
}

function chamberColor(phase, load) {
    if (phase < 180) {
        const heat = Math.max(0, 1 - phase / 120) * (0.4 + 0.6 * load);
        return heat > 0.6 ? C.yellow : heat > 0.25 ? C.orange : C.red;
    }
    if (phase < 360) return C.dark;
    if (phase < 540) return C.blue;
    return C.lavender;
}
