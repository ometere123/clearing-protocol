import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Composition, continueRender, delayRender, staticFile, Still } from "remotion";
import { DURATION, FPS, v } from "./lib/timeline"; import { Captions, Scene } from "./lib/ui"; import { End, Maya, Thumbnail } from "./scenes/Drawn"; import { Cheat, Explorer, Hook, Signed, SIGNED, Steps, Trigger, Views } from "./scenes/Live";
const Fonts: React.FC<{ children: React.ReactNode }> = ({ children }) => { const [h] = useState(() => delayRender("fonts")); useEffect(() => { void Promise.all([["Geist", "Geist-Variable"], ["GeistMono", "GeistMono-Variable"]].map(async ([n, f]) => { const x = new FontFace(n, `url(${staticFile(`fonts/${f}.woff2`)})`, { weight: "100 900" }); document.fonts.add(await x.load()); })).then(() => continueRender(h)); }, [h]); return <>{children}</>; };
const live = v(14), end = v(32);
const Film: React.FC = () => <Fonts><AbsoluteFill style={{ background: "#0c1428" }}>
  <Scene a={0} b={v(3)} dark><Hook /></Scene><Scene a={v(3)} b={v(14)} dark><Maya /></Scene><Scene a={v(14)} b={v(18) - 0.1}><Steps /></Scene><Scene a={v(18) - 0.1} b={v(20)}><Trigger /></Scene><Scene a={v(20)} b={v(24)}><Views /></Scene><Scene a={v(24)} b={v(29)}><Cheat /></Scene><Scene a={v(29)} b={v(29) + SIGNED}><Signed /></Scene><Scene a={v(29) + SIGNED} b={v(32)}><Explorer /></Scene><Scene a={v(32)} b={DURATION} dark><End /></Scene>
  <Captions dark={(t) => t < live || t >= end} /><Audio src={staticFile("audio/mix.wav")} /></AbsoluteFill></Fonts>;
export const Root: React.FC = () => <><Composition id="Main" component={Film} durationInFrames={DURATION * FPS} fps={FPS} width={1920} height={1080} /><Still id="Thumbnail" component={() => <Fonts><Thumbnail /></Fonts>} width={1920} height={1080} /></>;
