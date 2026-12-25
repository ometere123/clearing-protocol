# Source of the film

Makes [the film](https://youtu.be/f-emT43bHeY) with Remotion (React), Playwright and ffmpeg. It is not part of the app.

```bash
cd scripts/video
pnpm install --ignore-workspace
pnpm render
```

`pnpm render` mixes the sound, renders the film and the thumbnail, and writes the captions, all into `out/`, which Git ignores. It needs ffmpeg and a Chromium headless shell; set `REMOTION_BROWSER` to its path if it is not under `/opt/pw-browsers`. `node render.mjs stills 3 12.5` renders single pictures at those seconds into `out/`.

| Path | What it is |
| --- | --- |
| `src/lib/timeline.ts`, `src/lib/vo-timing.json`, `src/lib/cut.json` | When each sentence is spoken. Every picture change follows from it |
| `src/scenes/Live.tsx` | The scenes made of real recordings |
| `src/scenes/Drawn.tsx` | The drawn scenes, the end card and the thumbnail |
| `public/footage/` | The recorded round, its settled screen, its page on stellar.expert, and `round.json` with the time of each step and the transaction. The recording itself, `round.mp4`, is not in the repository because it is 18 MB. Record a new round to render the film again |
| `record/private.mjs` | Records a new round: `OUT_DIR=... node record/private.mjs`. It settles on Testnet and needs no wallet |
| `record/one-debt.mjs` | Pictures of the auditor's page for the same round. This film does not use them |
| `audio/voice-insert.mjs` | Adds one short passage to the finished voice |
| `audio/voice-cut.mjs` | Takes sentences out of the finished voice |
| `audio/voice-take.mjs` | One request to ElevenLabs. It does nothing if `vo-take.mp3` exists. The key comes from `ELEVENLABS_API_KEY` |
| `audio/make-sound.mjs` | The other sounds, and the mix |

The font is Geist (SIL Open Font License 1.1). Remotion is used under its free licence for individuals and small teams.
