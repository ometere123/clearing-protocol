import Link from "next/link";

const MODES = [
  { id: "standard", name: "Standard", says: "Everyone can check the amounts.", limits: "Up to 16 companies and 31 debts, owed in any pattern." },
  { id: "private", name: "Private", says: "The public never sees the amounts. The coordinator does.", limits: "Exactly 3 companies in a circle. The final payments are public." },
] as const;

/** The one place where someone picks a mode. It comes before any amount, and nothing in the product changes the mode afterwards. */
export function ModeChoice({ standard, private: hidden }: { standard: { href: string; label: string }; private: { href: string; label: string } }) {
  const to = { standard, private: hidden };
  return (
    <div className="grid g2 modes">
      {MODES.map((m) => (
        <section key={m.id} className="card mode" aria-labelledby={`mode-${m.id}`} data-mode={m.id}>
          <h2 className="h3" id={`mode-${m.id}`}>{m.name}</h2>
          <p className="mode-says">{m.says}</p>
          <p className="label">{m.limits}</p>
          <Link className="btn btn-primary" href={to[m.id].href}>{to[m.id].label}</Link>
        </section>
      ))}
    </div>
  );
}
