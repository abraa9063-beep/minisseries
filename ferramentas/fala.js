// Mede voz igual à ferramenta do navegador: RMS + tom (autocorrelação) a cada 40ms.
// Uso: node fala.js arquivo.raw (f32le mono 48k)
const fs = require('fs');
const buf = fs.readFileSync(process.argv[2]);
const x = new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
const sr = 48000, hop = Math.round(sr * 0.04), N = 2048;
const a = [];
for (let p = 0; p + 4096 < x.length; p += hop) {
  let s = 0; for (let i = 0; i < 4096; i++) s += x[p + i] * x[p + i];
  const db = 20 * Math.log10(Math.sqrt(s / 4096) + 1e-9);
  let e = 0; for (let i = 0; i < N; i++) e += x[p + i] * x[p + i];
  let f0 = 0;
  if (e / N >= 1e-4) {
    const minL = Math.floor(sr / 500), maxL = Math.floor(sr / 75); let best = 0, bl = 0;
    for (let l = minL; l <= maxL; l++) { let c = 0; for (let i = 0; i < N; i++) c += x[p + i] * x[p + i + l]; if (c > best) { best = c; bl = l; } }
    if (best / e > 0.5) f0 = Math.round(sr / bl);
  }
  a.push([p / sr, db, f0]);
}
const thr = -42, gap = 0.25; const segs = []; let cur = null;
for (const [t, db, f] of a) { const sp = db > thr && f > 0; if (sp) { if (!cur) cur = { s: t, e: t }; else if (t - cur.e <= gap) cur.e = t; else { segs.push(cur); cur = { s: t, e: t }; } } }
if (cur) segs.push(cur);
const sg = segs.filter(s => s.e - s.s >= 0.15);
const dur = x.length / sr; const fala = sg.reduce((q, s) => q + s.e - s.s, 0);
const gaps = sg.slice(1).map((s, i) => +(s.s - sg[i].e).toFixed(2));
const sorted = [...gaps].sort((p, q) => p - q);
console.log(JSON.stringify({ dur: +dur.toFixed(1), fala: +fala.toFixed(1), pct: Math.round(fala / dur * 100), medGap: sorted[Math.floor(sorted.length / 2)], gapsOver1_5: gaps.filter(g => g > 1.5), segs: sg.map(s => s.s.toFixed(1) + '-' + s.e.toFixed(1)).join(' ') }));
