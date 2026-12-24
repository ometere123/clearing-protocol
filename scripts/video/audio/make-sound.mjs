// Original sound design, synthesized from scratch (no samples, no third-party audio): soft ticks for discharges,
// a low swell for settlement, a small two-tone chime for verification moments. Deterministic: same input, same bytes.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const lib = (f) => JSON.parse(readFileSync(join(here, "..", "src", "lib", f), "utf8")); const vo = lib("vo-timing.json"), cut = lib("cut.json"); // as in src/lib/timeline.ts
const pause = (n) => cut.lead + cut.gap * cut.sections.filter((s) => s <= n).length; const v = (n) => pause(n) + vo.sentences[n].start;
const ev = { duration: cut.duration, ticks: [v(5), v(6), v(7), v(12) + 1, v(14), v(15), v(16), v(18) + 1.35, v(22), v(22) + 0.4, v(29) + 0.4, v(29) + 0.9, v(29) + 1.4, v(33), v(33) + 3.4, v(34) + 0.8], swells: [0.1, v(3), v(8), v(20), v(24), v(32), v(38), v(43)], chimes: [v(1) + 1.1, v(12) + 3, v(19) + 3, v(23) + 0.6, v(29) + 2.6, v(36) + 1.4, v(39) + 0.4, v(43)] };
const SR = 48000;
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x7fffffff) * 2 - 1; };
function render({ ticks, swells, chimes, duration }) {
  const n = Math.round(duration * SR); const L = new Float32Array(n), R = new Float32Array(n);
  const add = (i, l, r) => { if (i >= 0 && i < n) { L[i] += l; R[i] += r; } };
  for (const t of ticks) { // 35 ms damped high sine with a breath of noise, slightly panned
    const s0 = Math.round(t * SR); const pan = 0.15 * Math.sin(t * 3);
    for (let k = 0; k < SR * 0.08; k++) { const e = Math.exp(-k / (SR * 0.012)); const v = 0.22 * e * (Math.sin(2 * Math.PI * 2100 * k / SR) * 0.8 + rnd() * 0.2); add(s0 + k, v * (1 - pan), v * (1 + pan)); }
  }
  for (const t of swells) { // low swell: 55 Hz + 82.5 Hz, 1.6 s attack, 3.5 s release
    const s0 = Math.round(t * SR); const len = SR * 5.1;
    for (let k = 0; k < len; k++) { const x = k / SR; const e = x < 1.6 ? Math.sin((x / 1.6) * Math.PI / 2) ** 2 : Math.exp(-(x - 1.6) / 1.2); const v = 0.26 * e * (Math.sin(2 * Math.PI * 55 * x) + 0.6 * Math.sin(2 * Math.PI * 82.5 * x) + 0.25 * Math.sin(2 * Math.PI * 110 * x)); add(s0 + k, v, v); }
  }
  for (const t of chimes) { // two-tone bell, 1.4 s decay
    const s0 = Math.round(t * SR);
    for (let k = 0; k < SR * 1.6; k++) { const x = k / SR; const e = Math.exp(-x / 0.45); const v = 0.10 * e * (Math.sin(2 * Math.PI * 880 * x) + 0.5 * Math.sin(2 * Math.PI * 1320 * x) + 0.2 * Math.sin(2 * Math.PI * 2640 * x)); add(s0 + k, v, v); }
  }
  const buf = Buffer.alloc(44 + n * 4); const w = (o, s) => buf.write(s, o);
  w(0, "RIFF"); buf.writeUInt32LE(36 + n * 4, 4); w(8, "WAVE"); w(12, "fmt "); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); w(36, "data"); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4); buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4); }
  return buf;
}
const out = join(here, "..", "public", "audio"); mkdirSync(out, { recursive: true });
writeFileSync(join(out, "bed.wav"), render(ev));
// The voice, cut in the silence before each new part, over the quiet sound; -16 LUFS, the usual level for the web.
const cuts = [0, ...cut.sections.map((n) => vo.sentences[n].start - 0.12)]; const last = cuts.length - 1;
const parts = cuts.map((from, i) => `[c${i}]atrim=start=${from}${i < last ? `:end=${cuts[i + 1]}` : ""},asetpts=PTS-STARTPTS${i < last ? `,apad=pad_dur=${cut.gap}` : ""}[p${i}]`);
const all = (x) => cuts.map((_, i) => `[${x}${i}]`).join("");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(out, "vo-take.mp3"), "-i", join(out, "bed.wav"), "-filter_complex", `[0:a]asplit=${cuts.length}${all("c")};${parts.join(";")};${all("p")}concat=n=${cuts.length}:v=0:a=1,adelay=${cut.lead * 1000}:all=1,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${cut.duration}[v];[1:a]volume=0.32[b];[v][b]amix=inputs=2:duration=first:normalize=0,atrim=0:${cut.duration},loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000`, join(out, "mix.wav")]);
// Every sentence must be heard at the time that the pictures and the captions use.
const wav = readFileSync(join(out, "mix.wav")); const data = wav.indexOf("data") + 8;
vo.sentences.forEach((s, n) => { const from = Math.round(v(n) * SR), to = Math.round((v(n) + s.end - s.start) * SR); let sum = 0; for (let k = from; k < to; k++) sum += (wav.readInt16LE(data + k * 4) / 32768) ** 2; const db = 10 * Math.log10(sum / (to - from)); if (!(db > -28)) throw new Error(`Sentence ${n} is too quiet (${db.toFixed(1)} dB): ${s.text}`); });
console.log("wrote public/audio/bed.wav and mix.wav; every sentence is there");
