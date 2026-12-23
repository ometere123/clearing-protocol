import Link from "next/link";
import { ModeChoice } from "@/components/ModeChoice";
import { WorkedExample } from "@/components/WorkedExample";
import { EXPLORER, Outcome } from "@/features/private-round/Outcome.tsx";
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
          <ModeChoice private={{ href: "/private", label: "Try Private" }} standard={{ href: "/demo", label: "Or try Standard" }} />
          <p className="mono" style={{ fontSize: 12, letterSpacing: ".1em", color: "#b9c4e3", textTransform: "uppercase" }}>No wallet needed · Testnet only · Not audited · No real funds</p>
        </div>
      </section>

      <section className="block" aria-labelledby="p">
        <span className="eyebrow">The problem</span>
        <h2 id="p" className="h2" style={{ marginTop: 12, maxWidth: "20ch" }}>Everyone is owed money. Nobody has the cash to go first.</h2>
        <p className="lede" style={{ marginTop: 12, maxWidth: "62ch" }}>A owes B, B owes C, and C owes A. Each one waits for the other, although most of the debt could simply cancel. To cancel it, someone has to see all the numbers, and no company wants to publish what it owes.</p>
      </section>

      <section className="block pr-home" aria-labelledby="out">
        <span className="eyebrow">A real round, settled on Stellar Testnet</span>
        <h2 id="out" className="h2" style={{ margin: "12px 0 24px", maxWidth: "24ch" }}>240 owed. The public sees two payments of 10.</h2>
        <Outcome v={view} own={own} totals={totals} publicNote="Copied from the chain when the round settled." knownNote="You are on the coordinator's side here. The amounts are a made-up example, and were not readable on the chain." />
        <div className="row" style={{ marginTop: 16 }}><a className="btn btn-ghost" href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">See the transaction</a><Link className="btn btn-ghost" href="/private/recorded">Open this round</Link></div>
      </section>

      <section className="block ivory" style={{ borderRadius: 24, padding: "clamp(28px,5vw,64px)" }} aria-labelledby="t">
        <span className="eyebrow">Why you can believe it</span>
        <h2 id="t" className="h2" style={{ marginTop: 12, maxWidth: "24ch" }}>The contract checks the proof, then pays from it.</h2>
        <div className="grid g3" style={{ marginTop: 32 }}>
          <div className="card"><span className="chip ok">Checked on Stellar</span><h3 className="h3" style={{ marginTop: 10 }}>No other plan clears more</h3><p className="label" style={card}>A Groth16 proof shows that the hidden plan keeps to every declared limit and clears the most possible. The contract verifies it with Stellar’s BN254 functions from Protocol 25, “X-Ray”, and Protocol 26.</p></div>
          <div className="card"><span className="chip ok">Checked on Stellar</span><h3 className="h3" style={{ marginTop: 10 }}>All or nothing</h3><p className="label" style={card}>All three companies sign the exact settlement. The payments come from the proven numbers and move in one transaction. Change one, and the contract refuses.</p></div>
          <div className="card"><span className="chip warn">You still have to trust</span><h3 className="h3" style={{ marginTop: 10 }}>The coordinator and the demo keys</h3><p className="label" style={card}>The coordinator is the browser that opens the round and makes the proof, and it sees the amounts. The payments are public. One person made the proving keys, so this is for Testnet only. <Link href="/docs/limitations">All limits</Link></p></div>
        </div>
      </section>

      <section className="block" aria-labelledby="st">
        <div className="grid g2" style={{ alignItems: "center", gap: 40 }}>
          <div>
            <span className="eyebrow">Standard · for larger groups, with public amounts</span>
            <h2 id="st" className="h2" style={{ marginTop: 12 }}>Up to 16 companies, in any pattern.</h2>
            <p className="lede" style={{ marginTop: 12 }}>Everyone can read the amounts, and a certificate that anyone can check shows that the plan is the best one. The contract checks every limit again, but it does not check on Stellar that the plan is the best one. Private does.</p>
            <p className="label" style={card}>It helps when cash is short. In 307 of 718 made-up networks it cleared more than simple netting, and in 411 the same. <Link href="/docs/benchmarks">Read the benchmark</Link></p>
            <div className="row" style={{ marginTop: 16 }}><Link className="btn btn-ghost" href="/proof/latest">See a real settlement in USDC</Link></div>
          </div>
          <WorkedExample />
        </div>
      </section>

      <section className="block" aria-labelledby="pr">
        <span className="eyebrow">Go further</span>
        <h2 id="pr" className="h2" style={{ marginTop: 12, maxWidth: "22ch" }}>Use your own numbers.</h2>
        <div className="grid g2" style={{ marginTop: 32 }}>
          {[["/savings", "Savings report", "Load your past debts as a CSV file. See what could have cancelled. The file stays in your browser."], ["/lab", "Lab", "Compare with simpler methods, change a limit, and paste any certificate into the checker."], ["/app", "App", "Record debts with your partners and settle them in Standard mode. You need a wallet."], ["/developers", "API, SDK and CLI", "Solve and verify from your own code, offline, with the same engine."]].map(([href, name, says]) => (
            <Link key={href} href={href!} className="card" style={{ textDecoration: "none", color: "inherit" }}><h3 className="h3">{name} →</h3><p className="label" style={card}>{says}</p></Link>))}
        </div>
      </section>
    </div>
  );
}
