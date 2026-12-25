import Link from "next/link";
import type { Metadata } from "next";
import { articles } from "@/lib/docs/content";
export const metadata: Metadata = { title: "Docs", description: "How Clearing works, what it cannot do, and how to use it from your own code." };

/** Every page that the menu does not name. */
const PAGES: [string, [string, string, string][]][] = [
  ["Private rounds", [["/private", "Try it", "Settle a round yourself. You need no wallet."], ["/private/recorded", "Finished round", "Look at a round that already settled."], ["/private/check", "Check one debt", "Open a private link and let Stellar confirm the amount."]]],
  ["Larger groups, with public amounts", [["/demo", "Calculator", "Change the debts and limits of an example, and see the best plan."], ["/savings", "Savings report", "Load your own past debts. The file stays in your browser."], ["/proof/latest", "A finished settlement", "Check a real settlement in Testnet USDC."], ["/lab", "Lab", "Compare Clearing with simpler methods."], ["/app", "App", "Record debts with your partners and settle them. You need a wallet."]]],
  ["For developers", [["/developers", "Start building", "Use Clearing from your own code."], ["/developers/api/system", "API reference", "Every request and answer."], ["/developers/playground", "Playground", "Send a request from this site."]]],
];
const Group = ({ title, items }: { title: string; items: { href: string; name: string; says: string }[] }) => <div className="card"><h2 className="h3">{title}</h2><ul className="dx-list">{items.map((i) => <li key={i.href}><Link href={i.href}>{i.name}</Link><span>{i.says}</span></li>)}</ul></div>;

export default function DocsHome() {
  const arts = articles("docs"); const groups = [...new Set(arts.map((a) => a.group))];
  return (
    <div className="dx-article wide"><div className="dx-content wide">
      <h1>Docs</h1>
      <p className="dx-lede">How Clearing works, what it cannot do, and how to use it from your own code. Stellar Testnet only.</p>
      <div className="row" style={{ margin: "16px 0 28px" }}><Link className="btn btn-primary" href="/docs/private-rounds">How a private round works</Link><Link className="btn" href="/docs/limitations">What it cannot do</Link></div>
      <div className="grid g3">{PAGES.map(([title, items]) => <Group key={title} title={title} items={items.map(([href, name, says]) => ({ href, name, says }))} />)}</div>
      <p className="h3" style={{ margin: "40px 0 16px" }}>Read more</p>
      <div className="grid g3">{groups.map((g) => <Group key={g} title={g} items={arts.filter((a) => a.group === g).map((a) => ({ href: `/docs/${a.slug}`, name: a.title, says: a.summary }))} />)}</div>
    </div></div>
  );
}
