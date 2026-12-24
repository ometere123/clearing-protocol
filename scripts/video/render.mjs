// One command, from scripts/video: `pnpm render`. Mixes the sound, renders the 1920x1080 film and the thumbnail, writes the
// captions from the times that the film uses, and puts all of it in docs/submission/media/.
// `node render.mjs stills 3 12.5 40` renders single pictures at those seconds into out/.
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)); const OUT = join(here, "out"), MEDIA = join(here, "..", "..", "docs", "submission", "media"); mkdirSync(OUT, { recursive: true }); mkdirSync(MEDIA, { recursive: true });
const browserExecutable = process.env.REMOTION_BROWSER ?? "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
execFileSync("node", [join(here, "audio", "make-sound.mjs")], { stdio: "inherit" });
const serveUrl = await bundle({ entryPoint: join(here, "src", "index.ts"), publicDir: join(here, "public") }); const comp = (id) => selectComposition({ serveUrl, id, browserExecutable });
const [mode, ...seconds] = process.argv.slice(2);
if (mode === "stills") {
  const c = await comp("Main"); for (const s of seconds) await renderStill({ composition: c, serveUrl, frame: Math.round(s * 30), output: join(OUT, `still-${s}.png`), browserExecutable });
  await renderStill({ composition: await comp("Thumbnail"), serveUrl, output: join(OUT, "thumbnail.png"), browserExecutable }); process.exit(0);
}
let last = -1; await renderMedia({ composition: await comp("Main"), serveUrl, codec: "h264", crf: 17, pixelFormat: "yuv420p", audioCodec: "aac", audioBitrate: "192k", browserExecutable, concurrency: Number(process.env.CONCURRENCY ?? 3), outputLocation: join(OUT, "film.mp4"), onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`${p * 10} %`); } } });
await renderStill({ composition: await comp("Thumbnail"), serveUrl, output: join(OUT, "thumbnail.png"), browserExecutable });
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(OUT, "film.mp4"), "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "20", "-r", "30", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", join(MEDIA, "clearing-demo.mp4")]);
copyFileSync(join(OUT, "thumbnail.png"), join(MEDIA, "thumbnail.png"));
const lib = (f) => JSON.parse(readFileSync(join(here, "src", "lib", f), "utf8")); const vo = lib("vo-timing.json").sentences, cut = lib("cut.json"); const at = (n, t) => cut.lead + cut.gap * cut.sections.filter((s) => s <= n).length + t; // as in src/lib/timeline.ts
const stamp = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace(".", ",");
writeFileSync(join(MEDIA, "clearing-demo.srt"), vo.map((s, i) => `${i + 1}\n${stamp(at(i, s.start))} --> ${stamp(Math.min(at(i, s.end) + 0.35, vo[i + 1] ? at(i + 1, vo[i + 1].start) : cut.duration))}\n${s.text}\n`).join("\n"));
console.log("wrote clearing-demo.mp4, clearing-demo.srt and thumbnail.png in docs/submission/media/");
