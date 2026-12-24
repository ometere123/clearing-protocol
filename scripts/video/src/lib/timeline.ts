// Every picture change is tied to a spoken sentence: v(n) is the film time at which sentence n starts.
// The sentence times come from the voice service (vo-timing.json). The voice plays TEMPO times faster, after LEAD seconds.
import timing from "./vo-timing.json";
export const FPS = 30, LEAD = 0.35, TEMPO = 1.035, DURATION = 90;
const film = (t: number) => LEAD + t / TEMPO;
export const v = (n: number) => film(timing.sentences[n].start);
export const vEnd = (n: number) => film(timing.sentences[n].end);
export const CUES = timing.sentences.map((s, i) => ({ start: v(i), end: Math.min(i + 1 < timing.sentences.length ? v(i + 1) : 99, vEnd(i) + 0.35), text: s.text }));
