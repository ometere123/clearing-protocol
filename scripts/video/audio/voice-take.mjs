// ONE ElevenLabs request for the whole script (with character-level timestamps). Saves public/audio/vo-take.mp3 and
// src/lib/vo-timing.json (start/end of every sentence). Refuses to run again if the audio already exists; a failed
// request is reported, never retried. Key: ELEVENLABS_API_KEY (never written anywhere).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, "..");
const mp3 = join(root, "public", "audio", "vo-take.mp3"); const timing = join(root, "src", "lib", "vo-timing.json");
if (existsSync(mp3)) { console.log("vo-take.mp3 already exists; not regenerating"); process.exit(0); }
const key = process.env.ELEVENLABS_API_KEY; if (!key) throw new Error("ELEVENLABS_API_KEY is not set");
const script = readFileSync(join(root, "..", "..", "docs", "submission", "media", "VO_SCRIPT.md"), "utf8").trim().split("\n").join(" ");
const spoken = script; // no address is spoken
const VOICE = "onwK4e9ZLuTAKqWW03F9"; // Daniel, same voice and settings as before
const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify({ text: spoken, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.1, use_speaker_boost: true, speed: 1.0 } }) });
if (!r.ok) { console.error("FAILED", r.status, (await r.text()).slice(0, 300)); process.exit(1); }
const j = await r.json();
mkdirSync(dirname(mp3), { recursive: true }); writeFileSync(mp3, Buffer.from(j.audio_base64, "base64"));
const a = j.alignment, st = a.character_start_times_seconds, en = a.character_end_times_seconds;
// sentences: split the spoken text at ". " / ": " is NOT a split; only sentence-ending periods followed by a space or the end
const sentences = []; let i = 0;
while (i < spoken.length) {
  let k = i; while (k < spoken.length && !(/[.?!]/.test(spoken[k]) && (k + 1 === spoken.length || spoken[k + 1] === " "))) k++;
  sentences.push([i, Math.min(k, spoken.length - 1)]); i = k + 2;
}
const out = { voice: VOICE, characters: spoken.length, text: spoken, sentences: sentences.map(([s, e]) => ({ text: spoken.slice(s, e + 1), spoken: spoken.slice(s, e + 1), start: st[s], end: en[e] })), duration: en[en.length - 1] };
writeFileSync(timing, JSON.stringify(out, null, 1) + "\n"); console.log("characters", spoken.length, "duration", out.duration.toFixed(2), "sentences", out.sentences.length);
