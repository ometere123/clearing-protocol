// Every picture change is tied to a spoken sentence: v(n) is the film time at which sentence n starts.
// The sentence times come from the voice service (vo-timing.json). cut.json adds a short pause before each new part.
import cut from "./cut.json"; import timing from "./vo-timing.json";
export const FPS = 30, DURATION = cut.duration;
const pause = (n: number) => cut.lead + cut.gap * cut.sections.filter((s) => s <= n).length;
export const v = (n: number) => pause(n) + timing.sentences[n].start;
export const vEnd = (n: number) => pause(n) + timing.sentences[n].end;
export const CUES = timing.sentences.map((s, i) => ({ start: v(i), end: Math.min(i + 1 < timing.sentences.length ? v(i + 1) : DURATION, vEnd(i) + 0.35), text: s.text }));
