// Adds one short passage to the finished voice, with ONE ElevenLabs request, so that the rest of the take stays as it is.
//   node audio/voice-insert.mjs <n> "Text."      puts it before sentence n. Refuses if the text is already there. Key: ELEVENLABS_API_KEY (never written anywhere).
import { execFileSync } from "node:child_process"; import { readFileSync, writeFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."); const take = join(root, "public/audio/vo-take.mp3"), timing = join(root, "src/lib/vo-timing.json");
const n = Number(process.argv[2]), text = process.argv[3]; const t = JSON.parse(readFileSync(timing, "utf8")); if (!text || !t.sentences[n] || t.text.includes(text)) throw new Error("nothing to add");
const key = process.env.ELEVENLABS_API_KEY; if (!key) throw new Error("ELEVENLABS_API_KEY is not set");
const near = (a, b) => t.sentences.slice(a, b).map((s) => s.text).join(" ");
const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${t.voice}/with-timestamps?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify({ text, previous_text: near(Math.max(0, n - 3), n), next_text: near(n, n + 2), model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.1, use_speaker_boost: true, speed: 1.0 } }) });
if (!r.ok) { console.error("FAILED", r.status, (await r.text()).slice(0, 300)); process.exit(1); }
const j = await r.json(); const extra = join(root, "public/audio/insert.mp3"); writeFileSync(extra, Buffer.from(j.audio_base64, "base64"));
const st = j.alignment.character_start_times_seconds, en = j.alignment.character_end_times_seconds; const added = []; let i = 0;
for (const s of text.match(/[^.?!]+[.?!]/g).map((x) => x.trim())) { const a = text.indexOf(s, i), b = a + s.length - 1; added.push({ text: s, spoken: s, start: st[a], end: en[b] }); i = b; }
const cut = t.sentences[n].start - 0.12, length = en[en.length - 1] + 0.35; // cut in the silence before sentence n
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", take, "-i", extra, "-filter_complex", `[0:a]asplit[x][y];[x]atrim=end=${cut}[a];[1:a]aresample=44100,apad,atrim=end=${length},asetpts=PTS-STARTPTS[b];[y]atrim=start=${cut},asetpts=PTS-STARTPTS[c];[a][b][c]concat=n=3:v=0:a=1`, "-b:a", "128k", join(root, "public/audio/new.mp3")]);
execFileSync("mv", [join(root, "public/audio/new.mp3"), take]); execFileSync("rm", [extra]);
const move = (s, by) => ({ ...s, start: s.start + by, end: s.end + by }); const sentences = [...t.sentences.slice(0, n), ...added.map((s) => move(s, cut)), ...t.sentences.slice(n).map((s) => move(s, length))];
writeFileSync(timing, JSON.stringify({ ...t, characters: t.characters + text.length + 1, text: sentences.map((s) => s.text).join(" "), sentences, duration: t.duration + length }, null, 1) + "\n"); console.log(added.map((s) => `${s.start.toFixed(2)}-${s.end.toFixed(2)} ${s.text}`).join("\n"), "added", length.toFixed(2), "s");
