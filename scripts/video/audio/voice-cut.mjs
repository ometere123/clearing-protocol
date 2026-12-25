// Takes sentences out of the finished voice, so that the rest of the take stays as it is. No request to the voice service.
//   node audio/voice-cut.mjs <first> <next>      removes the sentences from <first> up to, but not including, <next>
import { execFileSync } from "node:child_process"; import { readFileSync, renameSync, writeFileSync } from "node:fs"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), ".."); const take = join(root, "public/audio/vo-take.mp3"), timing = join(root, "src/lib/vo-timing.json"), made = join(root, "public/audio/new.mp3");
const [a, b] = process.argv.slice(2).map(Number); const t = JSON.parse(readFileSync(timing, "utf8")); if (!(a > 0 && b > a && t.sentences[b])) throw new Error("nothing to cut");
const from = t.sentences[a].start - 0.12, to = t.sentences[b].start - 0.12, length = to - from; // both cuts are in the silence before a sentence
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", take, "-filter_complex", `[0:a]asplit[x][y];[x]atrim=end=${from}[a];[y]atrim=start=${to},asetpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=0:a=1`, "-b:a", "192k", made]); renameSync(made, take);
const sentences = [...t.sentences.slice(0, a), ...t.sentences.slice(b).map((s) => ({ ...s, start: s.start - length, end: s.end - length }))]; const text = sentences.map((s) => s.text).join(" ");
writeFileSync(timing, `${JSON.stringify({ ...t, characters: text.length, text, sentences, duration: t.duration - length }, null, 1)}\n`); console.log(`removed ${b - a} sentences, ${length.toFixed(2)} s; the voice is now ${(t.duration - length).toFixed(2)} s`);
