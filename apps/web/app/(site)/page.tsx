import Link from "next/link";
import { EXPLORER, Outcome } from "@/features/private-round/Outcome.tsx";
import { STORY } from "@/features/private-round/lib/names.ts";
import { recorded } from "@/features/private-round/lib/recorded.ts";
import "@/features/private-round/private-round.css";

const card = { fontSize: 15, marginTop: 8 };

export default function Home() {
  const { view, own, totals, transaction } = recorded;
  return (
    <div className="wrap">
      <section className="hero dark" aria-labelledby="h">
        <div className="stack" style={{ ["--gap" as any]: "24px" }}>
          <span className="eyebrow">Private debt clearing · Stellar</span>
          <h1 id="h" className="h2" style={{ maxWidth: "24ch" }}>Three companies settle their debts. <span className="hl" style={{ padding: 0, backgroundImage: "linear-gradient(transparent 64%, #b88a50 64% 90%, transparent 90%)" }}>Stellar verifies it was the best possible deal</span>, without seeing what they owed.</h1>
          <p className="lede">“Best” means the most debt cleared within the limits each company declared.</p>
          <p>The public never sees what they owe. The browser that opens the round, called the coordinator, does.</p>
          <div className="row"><Link className="btn btn-bronze" href="/private">Try it</Link><Link className="btn btn-ghost" href="/private/recorded">See a finished round</Link></div>
          <p className="mono" style={{ fontSize: 12, letterSpacing: ".1em", color: "#b9c4e3", textTransform: "uppercase" }}>No wallet needed · Testnet only · Not audited · No real funds</p>
        </div>
      </section>

      <section className="block" aria-labelledby="p">
        <span className="eyebrow">The problem</span>
        <h2 id="p" className="h2" style={{ marginTop: 12, maxWidth: "20ch" }}>Everyone is owed money. Nobody has the cash to go first.</h2>
        <p className="lede" style={{ marginTop: 12, maxWidth: "62ch" }}>{STORY}</p>
        <p className="lede" style={{ marginTop: 12, maxWidth: "62ch" }}>Alpha owes Bravo, Bravo owes Charlie, and Charlie owes Alpha. Each one waits to be paid, although most of the debt could simply cancel. To cancel it, someone has to see all the numbers, and no company wants to publish what it owes.</p>
      </section>

      <section className="block pr-home" aria-labelledby="out">
        <span className="eyebrow">A real round, settled on Stellar Testnet</span>
        <h2 id="out" className="h2" style={{ margin: "12px 0 24px", maxWidth: "24ch" }}>240 owed. The public sees two payments of 10.</h2>
        <Outcome v={view} own={own} totals={totals} publicNote="Copied from Stellar when the round settled." knownTitle="What the coordinator sees" knownNote="The companies and the amounts are made up. The settlement is real, and the public could not read the amounts on Stellar." />
        <div className="row" style={{ marginTop: 16 }}><a className="btn btn-ghost" href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">See the transaction</a><Link className="btn btn-ghost" href="/private/recorded">Open this round</Link></div>
      </section>

      <section className="block ivory" style={{ borderRadius: 24, padding: "clamp(28px,5vw,64px)" }} aria-labelledby="t">
        <span className="eyebrow">Why you can believe it</span>
        <h2 id="t" className="h2" style={{ marginTop: 12, maxWidth: "24ch" }}>Stellar checks the proof, then pays from it.</h2>
        <div className="grid g3" style={{ marginTop: 32 }}>
          <div className="card"><span className="chip ok">Checked on Stellar</span><h3 className="h3" style={{ marginTop: 10 }}>No other plan clears more</h3><p className="label" style={card}>The round comes with a proof that the hidden plan keeps to every limit the companies declared, and that no other plan clears more debt. Stellar checks it before any money moves. <Link href="/docs/private-rounds">How the proof works</Link></p></div>
          <div className="card"><span className="chip ok">Checked on Stellar</span><h3 className="h3" style={{ marginTop: 10 }}>All or nothing</h3><p className="label" style={card}>All three companies sign the exact settlement. The payments come from the proven numbers and move in one transaction. Change one, and Stellar refuses.</p></div>
          <div className="card"><span className="chip warn">You still have to trust</span><h3 className="h3" style={{ marginTop: 10 }}>The coordinator and the test keys</h3><p className="label" style={card}>The coordinator sees the amounts. The payments are public. One person made the keys that create the proofs, so this is for Testnet only. <Link href="/docs/limitations">All limits</Link></p></div>
        </div>
      </section>

      <p style={{ marginTop: 40 }}>Larger group? <Link href="/demo">Use public amounts.</Link></p>
    </div>
  );
}
