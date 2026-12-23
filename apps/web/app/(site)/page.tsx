import Link from "next/link";
import { ModeChoice } from "@/components/ModeChoice";
import { WorkedExample } from "@/components/WorkedExample";

export default function Home() {
  return (
    <div className="wrap">
      <section className="hero dark" aria-labelledby="h">
        <div className="stack" style={{ ["--gap" as any]: "24px" }}>
          <span className="eyebrow">Obligation clearing · Stellar Soroban</span>
          <h1 id="h" className="h1"><span className="hl" style={{ backgroundImage: "linear-gradient(transparent 64%, #b88a50 64% 90%, transparent 90%)" }}>Settle more.</span> Keep your business running.</h1>
          <p className="lede">Clearing lets companies that owe each other cancel what they can and pay only the difference, in one Stellar transaction.</p>
          <ModeChoice standard={{ href: "/demo", label: "Try Standard" }} private={{ href: "/private", label: "Try Private" }} />
          <div className="row"><span>Neither demo needs a wallet. Have invoices to clear?</span><Link className="btn btn-ghost" href="/app">Open the app</Link></div>
          <p className="mono" style={{ fontSize: 12, letterSpacing: ".1em", color: "#b9c4e3", textTransform: "uppercase" }}>Testnet only · Non-custodial · No real funds</p>
        </div>
      </section>

      <section className="block" aria-labelledby="ex">
        <div className="grid g2" style={{ alignItems: "center", gap: 40 }}>
          <div>
            <span className="eyebrow">How it works</span>
            <h2 id="ex" className="h2" style={{ marginTop: 12 }}>Debts cancel in a circle. Only the rest is paid.</h2>
            <p className="lede" style={{ marginTop: 12 }}>Clearing cancels as much as your own limits allow and moves only the cash that is left. Nothing executes unless every party signs and the contract checks the limits.</p>
          </div>
          <WorkedExample />
        </div>
      </section>

      <section className="block" aria-labelledby="fl">
        <span className="eyebrow">Flagship Testnet settlement</span>
        <h2 id="fl" className="h2" style={{ marginTop: 12, maxWidth: "24ch" }}>210 discharged. 20 moved. 30 left open.</h2>
        <p className="lede" style={{ marginTop: 12, maxWidth: "62ch" }}>A owes B 100, B owes C 80, C owes A 60. A will spend at most 20; B and C each insist on receiving at least 10. Clearing discharged 210 of 240 and moved 20 in cash, atomically on Stellar Testnet, in both our test token (CLRUSD) and Circle-issued Testnet USDC. The 30 left open could not clear within those limits.</p>
        <div className="row" style={{ marginTop: 16 }}>
          <a className="btn btn-ghost" href="/evidence/bundle-flagship-clrusd.json" download>Proof bundle (CLRUSD)</a>
          <a className="btn btn-ghost" href="/evidence/bundle-flagship-usdc.json" download>Proof bundle (Testnet USDC)</a>
          <Link className="btn btn-ghost" href="/proof/latest">Verify in your browser</Link>
        </div>
        <p className="label" style={{ marginTop: 8, fontSize: 13 }}>Testnet only. Each bundle verifies offline as mathematically verified and online against public Soroban RPC as execution verified (RPC retention is limited, so older transactions may become unavailable).</p>
      </section>

      <section className="block" aria-labelledby="mr">
        <span className="eyebrow">Measured result · synthetic benchmark</span>
        <h2 id="mr" className="h2" style={{ marginTop: 12, maxWidth: "26ch" }}>When limits bind, plain netting discharges less.</h2>
        <p className="lede" style={{ marginTop: 12, maxWidth: "66ch" }}>On 718 synthetic networks with per-party spend caps, protected reserves and receipt floors, plain multilateral netting, held to the same limits, reached a strictly lower priority-weighted discharge than Clearing in 307 and tied in 411. It was never higher, because that is the objective Clearing maximizes. Where the outcome is equal, the cash moved is the same. Every optimal plan carries a certificate anyone can check, and the contract re-enforces every limit on-chain.</p>
        <div className="row" style={{ marginTop: 16 }}><Link className="btn btn-ghost" href="/docs/benchmarks">Read the benchmark</Link><Link className="btn btn-ghost" href="/lab">Compare in the lab</Link></div>
      </section>

      <section className="block" aria-labelledby="p">
        <span className="eyebrow">The business problem</span>
        <h2 id="p" className="h2" style={{ marginTop: 12, maxWidth: "20ch" }}>Everyone is owed money. Nobody has the cash to go first.</h2>
        <div className="grid g3" style={{ marginTop: 32 }}>
          <div className="card accent"><h3 className="h3">Paying gross is wasteful</h3><p className="lede" style={{ fontSize: 16, marginTop: 8 }}>If A pays B, B pays C and C pays A, each needs full cash before anyone is paid. The cycle itself needs none.</p></div>
          <div className="card accent"><h3 className="h3">Limits stay yours</h3><p className="lede" style={{ fontSize: 16, marginTop: 8 }}>Set a spend cap, a protected balance and a minimum receipt. The plan never exceeds them, and the contract enforces them again at settlement.</p></div>
          <div className="card accent"><h3 className="h3">What cannot clear stays open</h3><p className="lede" style={{ fontSize: 16, marginTop: 8 }}>Invoices that would break a limit are left alone, shown as open, and never silently written off.</p></div>
        </div>
      </section>

      <section className="block ivory" style={{ borderRadius: 24, padding: "clamp(28px,5vw,64px)" }} aria-labelledby="t">
        <span className="eyebrow">Trust boundary</span>
        <h2 id="t" className="h2" style={{ marginTop: 12, maxWidth: "22ch" }}>Optimal off-chain. Enforced on-chain. Checkable by anyone.</h2>
        <div className="grid g3" style={{ marginTop: 32 }}>
          <div className="card"><span className="chip info">Off-chain</span><h3 className="h3" style={{ marginTop: 10 }}>The optimizer proves its answer</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>An exact integer solver returns a plan plus a certificate. A second, independent implementation re-checks the certificate before the interface will call it verified.</p></div>
          <div className="card"><span className="chip ok">On-chain</span><h3 className="h3" style={{ marginTop: 10 }}>The contract enforces feasibility</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Every party signs the exact plan. The contract rechecks live balances, caps, reserves and receipt floors and settles all-or-nothing. It does not verify optimality on-chain, and we say so.</p></div>
          <div className="card"><span className="chip warn">Authority</span><h3 className="h3" style={{ marginTop: 10 }}>Soroban decides what happened</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Our database only coordinates. A settlement is shown as confirmed only after the receipt is read back from the chain.</p></div>
        </div>
      </section>

      <section className="block" aria-labelledby="pr">
        <span className="eyebrow">Proof, not promises</span>
        <h2 id="pr" className="h2" style={{ marginTop: 12, maxWidth: "22ch" }}>Check the work yourself.</h2>
        <div className="grid g2" style={{ marginTop: 32 }}>
          <Link href="/savings" className="card" style={{ textDecoration: "none", color: "inherit" }}><h3 className="h3">Savings report →</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Load your past debts as a CSV file. See what could have cancelled. The file stays in your browser.</p></Link>
          <Link href="/lab" className="card" style={{ textDecoration: "none", color: "inherit" }}><h3 className="h3">Lab →</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Compare against fair baselines, sweep a spend cap, and paste any certificate into the checker.</p></Link>
          <Link href="/proof/latest" className="card" style={{ textDecoration: "none", color: "inherit" }}><h3 className="h3">A real Testnet settlement →</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Transaction, receipt and the commands to re-verify it independently.</p></Link>
          <Link href="/developers" className="card" style={{ textDecoration: "none", color: "inherit" }}><h3 className="h3">API, SDK and CLI →</h3><p className="label" style={{ marginTop: 8, fontSize: 15 }}>Solve and verify from your own code, offline, with the same engine.</p></Link>
        </div>
      </section>
    </div>
  );
}
