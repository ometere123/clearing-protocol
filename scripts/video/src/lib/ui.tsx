import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, G } from "./theme"; import { CUES, FPS } from "./timeline";
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const useT = () => useCurrentFrame() / FPS;
/** 0 to 1 between two film times. */
export const pr = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: EASE });
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const Scene: React.FC<{ a: number; b: number; dark?: boolean; children: React.ReactNode }> = ({ a, b, dark, children }) => {
  const t = useT(); if (t < a - 0.15 || t > b + 0.15) return null;
  return <AbsoluteFill style={{ opacity: a <= 0 ? 1 : interpolate(t, [a - 0.15, a + 0.15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), background: dark ? `radial-gradient(1300px 850px at 50% 45%, #22335f, ${C.deep} 78%)` : C.ivory, color: dark ? C.ivory : C.navy, fontFamily: G }}>{children}</AbsoluteFill>;
};
/** A window with a part of a 1920x1080 picture. View: centre x, centre y and width of the visible part, in picture pixels. */
export type View = [number, number, number];
export const between = (p: number, a: View, b: View): View => [mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p)];
const BOX = { x: 160, y: 70, w: 1600, h: 850 };
export const Screen: React.FC<{ view: View; children: React.ReactNode }> = ({ view: [cx, cy, w], children }) => {
  const k = BOX.w / w;
  return <div style={{ position: "absolute", left: BOX.x, top: BOX.y, width: BOX.w, height: BOX.h, borderRadius: 20, overflow: "hidden", background: "#fff", border: `1px solid ${C.line}`, boxShadow: "0 40px 90px -30px rgba(20,32,57,.4)" }}>
    <div style={{ position: "absolute", width: 1920 * k, height: 1080 * k, left: BOX.w / 2 - cx * k, top: BOX.h / 2 - cy * k }}>{children}</div></div>;
};
export const Round: React.FC<{ from: number; rate?: number }> = ({ from, rate = 1 }) => <OffthreadVideo muted src={staticFile("footage/round.mp4")} startFrom={Math.round(from * FPS)} playbackRate={rate} style={{ width: "100%", height: "100%" }} />;
export const Captions: React.FC<{ dark: (t: number) => boolean }> = ({ dark }) => {
  const t = useT(); const c = CUES.find((x) => t >= x.start && t < x.end); if (!c) return null;
  return <div style={{ position: "absolute", left: 100, right: 100, bottom: 46, height: 80, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: G, fontSize: c.text.length > 82 ? 37 : 42, whiteSpace: "nowrap", fontWeight: 560, letterSpacing: "-.012em", color: dark(t) ? C.ivory : C.navy }}>{c.text}</div>;
};
