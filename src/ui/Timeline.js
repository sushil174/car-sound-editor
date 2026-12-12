const EVENT_COLORS = { shift: '#29adff', landing: '#ffa300', impact: '#ff004d', bumpStop: '#ffec27', rollover: '#ff77a8' };

export function drawTimeline(canvas, recording, redline, squealOf) {
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    const c = canvas.getContext('2d');
    c.fillStyle = '#1d2b53';
    c.fillRect(0, 0, w, h);
    c.font = '11px monospace';
    if (!recording) {
        c.fillStyle = '#c2c3c7';
        c.fillText('no recording: record one in the playground with P, then load it', 8, 18);
        return;
    }
    const { frames, step, events } = recording.data;
    const duration = recording.duration;
    const x = (t) => w * t / duration;
    const top = 20, height = h - 30;

    c.fillStyle = '#7e2553';
    for (let i = 0; i < frames.length; i += 2) {
        const th = frames[i].throttle;
        if (th > 0) c.fillRect(x(i * step), top + height * (1 - th * 0.3), Math.max(1, x(2 * step)), height * th * 0.3);
    }
    c.strokeStyle = '#00e436';
    c.beginPath();
    for (let i = 0; i < frames.length; i++) {
        if (frames[i].rpm === undefined) continue;
        c.lineTo(x(i * step), top + height * (1 - frames[i].rpm / redline));
    }
    c.stroke();

    if (squealOf) {
        c.fillStyle = '#ffec27';
        for (let i = 0; i < frames.length; i += 2) {
            const s = squealOf(frames[i]);
            if (s > 0.02) c.fillRect(x(i * step), top + height - 3 - s * 12, Math.max(1, x(2 * step)), 2);
        }
    }

    for (const e of events) {
        const color = EVENT_COLORS[e.type];
        if (!color) continue;
        c.fillStyle = color;
        c.fillRect(x(e.t), top, 1, 8);
    }

    c.fillStyle = '#fff1e8';
    c.fillRect(x(recording.t), 0, 2, h);
    c.fillText(`${recording.t.toFixed(1)} / ${duration.toFixed(1)} s   rpm (green), throttle (purple), squeal (yellow), events`, 8, 14);
}

export function seekOnClick(canvas, getRecording) {
    const seek = (e) => {
        const r = getRecording();
        if (!r) return;
        const box = canvas.getBoundingClientRect();
        r.t = Math.max(0, Math.min(r.duration, (e.clientX - box.left) / box.width * r.duration));
    };
    canvas.addEventListener('mousedown', (e) => {
        seek(e);
        const move = (m) => seek(m);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', () => window.removeEventListener('mousemove', move), { once: true });
    });
}
