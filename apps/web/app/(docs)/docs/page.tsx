import Link from "next/link";
import type { Metadata } from "next";
import { articles } from "@/lib/docs/content";
import { PAGES } from "@/lib/docs/pages";
export const metadata: Metadata = { title: "Docs", description: "How Clearing works, what it cannot do, and how to use it from your own code." };

const Group = ({ title, items }: { title: string; items: { href: string; title: string; says: string }[] }) => <div className="card"><h2 className="h3">{title}</h2><ul className="dx-list">{items.map((i) => <li key={i.href}><Link href={i.href}>{i.title}</Link><span>{i.says}</span></li>)}</ul></div>;

export default function DocsHome() {
  const arts = articles("docs"); const groups = [...new Set(arts.map((a) => a.group))];
  return (
    <div className="dx-article wide"><div className="dx-content wide">
      <h1>Docs</h1>
      <p className="dx-lede">How Clearing works, what it cannot do, and how to use it from your own code. Stellar Testnet only.</p>
      <div className="row" style={{ margin: "16px 0 28px" }}><Link className="btn btn-primary" href="/docs/private-rounds">How a private round works</Link><Link className="btn" href="/docs/limitations">What it cannot do</Link></div>
      <div className="grid g3">{PAGES.map((g) => <Group key={g.title} {...g} />)}</div>
      <details className="dx-ref"><summary>Reference</summary>
        <div className="grid g3">{groups.map((g) => <Group key={g} title={g} items={arts.filter((a) => a.group === g).map((a) => ({ href: `/docs/${a.slug}`, title: a.title, says: a.summary }))} />)}</div>
      </details>
    </div></div>
  );
}
