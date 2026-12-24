// The scenes made of real recordings: one private round on the live site (record/private.mjs), and its page on Stellar's explorer.
import React from "react";
import { Img, Sequence, staticFile } from "remotion";
import { C, G } from "../lib/theme"; import { FPS, v } from "../lib/timeline"; import { between, pr, Round, Screen, useT, View } from "../lib/ui"; import round from "../../public/footage/round.json";
const m = round.marks; const at = (t: number) => Math.round(t * FPS); const Full = ({ src }: { src: string }) => <Img src={staticFile(src)} style={{ width: "100%", height: "100%" }} />;
const BOTH: View = [960, 484, 1420], LEFT: View = [750, 400, 1100], RIGHT: View = [1170, 400, 1100];
export const Hook: React.FC = () => { const t = useT(); const go = pr(t, v(1) - 0.2, v(1) + 1.1); const pub = pr(t, v(2), v(2) + 0.7);
  return <><div style={{ position: "absolute", top: 180, width: "100%", textAlign: "center", fontFamily: G, opacity: 1 - pub }}><div style={{ fontSize: 340, fontWeight: 680, letterSpacing: "-.055em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{Math.round(240 - 210 * go)}</div><div style={{ fontSize: 54, color: "#c5cee3", marginTop: 26 }}>{go > 0.5 ? "still owed" : "of debt"}</div><div style={{ fontSize: 54, color: "#e3b777", marginTop: 18, opacity: pr(t, v(1) + 1.2, v(1) + 1.8) }}>with 20 in cash</div></div>
    <div style={{ position: "absolute", inset: 0, opacity: pub }}><Screen view={between(pr(t, v(2), v(3)), [720, 390, 1060], [700, 375, 1000])}><Full src="footage/views.png" /><Lit x={966} w={668} o={0.9} /></Screen></div></>; };
const Chip: React.FC<{ from: number; colour: string; top?: number; children: string }> = ({ from, colour, top = 800, children }) => { const t = useT(); const p = pr(t, from, from + 0.35); return <div style={{ position: "absolute", left: 560, right: 160, top, textAlign: "center", fontFamily: G, opacity: p, transform: `scale(${1.12 - 0.12 * p})` }}><span style={{ background: colour, color: "#fff", borderRadius: 99, padding: "20px 50px", fontSize: 46, fontWeight: 650 }}>{children}</span></div>; };
/** A part of the recording between two film times. It plays at the speed that fits. */
const Clip: React.FC<{ a: number; b: number; from: number; to: number }> = ({ a, b, from, to }) => <Sequence from={at(a)} durationInFrames={at(b) - at(a) + 6} layout="none"><Round from={from} rate={(to - from) / (b - a)} /></Sequence>;
const WHOLE: View = [960, 507, 1500];
export const Steps: React.FC = () => <><Screen view={WHOLE}><Clip a={v(14)} b={v(15)} from={m["Enter the debts"] - 0.5} to={m["Enter the debts"] + 0.9} /><Clip a={v(15)} b={v(16)} from={m["Accept the debts"] - 1.2} to={m["Accept the debts"] + 0.8} /><Clip a={v(16)} b={v(17)} from={m["Set limits"] - 2.2} to={m["Set limits"] - 0.1} /><Clip a={v(17)} b={v(18)} from={m["Set limits"]} to={m["Set limits"] + 3} /></Screen><Chip from={v(17) + 0.2} colour={C.blue}>Encrypted in the browser</Chip></>;
export const Trigger: React.FC = () => { const t = useT(); const a = v(18) - 0.1, press = v(18) + 1.35; const z = pr(t, a, a + 1.1); // the press lands on "one click"
  return <Screen view={between(z, WHOLE, [960, 494, 1450])}><Sequence from={at(a)} layout="none"><Round from={m["press-proof"] - (press - a)} /></Sequence></Screen>; };
const Lit: React.FC<{ x: number; w: number; o: number }> = ({ x, w, o }) => <div style={{ position: "absolute", left: `${(x / 1920) * 100}%`, top: `${(106 / 1080) * 100}%`, width: `${(w / 1920) * 100}%`, height: `${(702 / 1080) * 100}%`, background: "rgba(247,245,240,.86)", opacity: o }} />;
export const Views: React.FC = () => { const t = useT(); const toPublic = pr(t, v(21) - 0.2, v(21) + 0.6), both = pr(t, v(23), v(23) + 0.9); const view = both > 0 ? between(both, LEFT, BOTH) : between(toPublic, RIGHT, LEFT);
  return <><Screen view={view}><Full src="footage/views.png" /><Lit x={286} w={668} o={(1 - toPublic) * pr(t, v(20), v(20) + 0.5)} /><Lit x={966} w={668} o={toPublic * (1 - both)} /></Screen>
    <div style={{ position: "absolute", left: 1000, width: 686, top: 668, textAlign: "center", fontFamily: G, background: C.green, color: "#fff", borderRadius: 26, padding: "24px 20px", fontSize: 44, lineHeight: 1.25, fontWeight: 600, opacity: pr(t, v(23) + 0.5, v(23) + 1.1) }}>Proof checked on Stellar.<br />No other plan clears more.</div></>; };
export const Cheat: React.FC = () => { const t = useT(); const a = v(24), one = v(25) + 0.9, two = v(27); const z = pr(t, a + 0.5, one - 0.3);
  return <><Screen view={between(z, WHOLE, [960, 494, 1450])}><Sequence from={at(a)} durationInFrames={at(two) - at(a)} layout="none"><Round from={m.try - (one - a)} /></Sequence><Sequence from={at(two)} layout="none"><Round from={m.try2 - 0.9} /></Sequence></Screen>
    {t < two ? <Chip from={v(26)} colour={C.red}>Refused. No money moved.</Chip> : <Chip from={v(28)} colour={C.red}>Refused again.</Chip>}</>; };
export const SIGNED = 2.3;
export const Signed: React.FC = () => <Screen view={WHOLE}><Clip a={v(29)} b={v(29) + SIGNED} from={m.approveA - 0.2} to={m.approved + 0.3} /></Screen>;
export const Explorer: React.FC = () => { const t = useT(); const a = v(29) + SIGNED; return <Screen view={between(pr(t, a, a + 1.6), [960, 510, 1920], [700, 362, 1340])}><Full src="footage/explorer.png" /></Screen>; };
/** One debt, shown to an auditor: the live page asks, then the live contract confirms. */
export const OneDebt: React.FC = () => { const t = useT(); const yes = v(39) + 0.3; const p = pr(t, yes, yes + 0.35);
  return <><Screen view={between(pr(t, v(38) + 0.4, yes), WHOLE, [960, 500, 1440])}><Full src="footage/debt-asking.png" /><div style={{ position: "absolute", inset: 0, opacity: p }}><Full src="footage/debt-confirmed.png" /></div></Screen>
    {t < v(39) + 0.3 ? null : t < v(40) ? <Chip top={545} from={yes + 0.3} colour={C.green}>Confirmed by Stellar</Chip> : <Chip top={545} from={v(40)} colour={C.blue}>The other debts stay hidden</Chip>}</>; };
