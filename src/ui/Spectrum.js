const LOW = 30, HIGH = 10000;

export function drawSpectrum(canvas, analyser, marks = []) {
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    const c = canvas.getContext('2d');
    c.fillStyle = '#000000';
    c.fillRect(0, 0, w, h);
    const x = (f) => w * Math.log(f / LOW) / Math.log(HIGH / LOW);

    c.fillStyle = '#5f574f';
    c.font = '11px monospace';
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000]) {
        c.fillRect(x(f), 0, 1, h);
        c.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x(f) + 3, h - 4);
    }
    if (!analyser) return;

    const bins = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(bins);
    const hz = analyser.context.sampleRate / analyser.fftSize;
    c.strokeStyle = '#00e436';
    c.beginPath();
    for (let i = 1; i < bins.length; i++) {
        const f = i * hz;
        if (f < LOW || f > HIGH) continue;
        const y = h * (1 - (bins[i] + 100) / 90);
        c.lineTo(x(f), Math.max(0, Math.min(h, y)));
    }
    c.stroke();

    for (const { f, color, label } of marks) {
        if (f < LOW || f > HIGH) continue;
        c.fillStyle = color;
        c.fillRect(x(f), 0, 1, h);
        c.fillText(label, x(f) + 3, 14);
    }
}
