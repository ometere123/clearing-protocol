import Link from "next/link";

const MODES = [
  { id: "private", name: "Private", says: "The public never sees the amounts. The coordinator does.", limits: "Exactly 3 companies in a circle. Stellar checks the proof that the plan is the best one. The final payments are public." },
  { id: "standard", name: "Standard", says: "Everyone can check the amounts.", limits: "For larger groups, with public amounts: up to 16 companies and 27 debts, owed in any pattern." },
] as const;

/** The one place where someone picks a mode. Private is the main choice. It comes before any amount, and nothing in the product changes the mode afterwards. */
export function ModeChoice({ standard, private: hidden }: { standard: { href: string; label: string }; private: { href: string; label: string } }) {
  const to = { standard, private: hidden };
  return (
    <div className="grid modes">
      {MODES.map((m) => (
        <section key={m.id} className={`card mode ${m.id === "private" ? "main" : "quiet"}`} aria-labelledby={`mode-${m.id}`} data-mode={m.id}>
          <h2 className="h3" id={`mode-${m.id}`}>{m.name}</h2>
          <p className="mode-says">{m.says}</p>
          <p className="label">{m.limits}</p>
          <Link className={m.id === "private" ? "btn btn-primary" : "mode-link"} href={to[m.id].href}>{to[m.id].label}</Link>
        </section>
      ))}
    </div>
  );
}
