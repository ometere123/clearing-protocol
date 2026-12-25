"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./Wordmark";
import { WalletButton } from "./WalletButton";

export const LINKS = [["/private", "Try it"], ["/private/recorded", "Finished round"], ["/docs", "Docs"]] as const;
/** Pages of the calculator for larger groups. Signing in belongs to them; a private round needs no account. */
const SIGN_IN = ["/demo", "/lab", "/savings", "/proof"];
const active = (p: string, h: string) => p === h || (h === "/docs" && p.startsWith("/docs/"));

export function SiteNav() {
  const p = usePathname() ?? "/"; const signIn = SIGN_IN.some((x) => p === x || p.startsWith(`${x}/`));
  const [open, setOpen] = useState(false); const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return; const close = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    addEventListener("keydown", close); return () => removeEventListener("keydown", close);
  }, [open]);
  return (
    <header className="site-header">
      <div className="wrap bar">
        <Link href="/" className="brand" aria-label="Clearing home"><Wordmark /></Link>
        <nav className="capsule" aria-label="Primary">
          {LINKS.map(([h, l]) => <Link key={h} href={h} aria-current={active(p, h) ? "page" : undefined}>{l}</Link>)}
        </nav>
        <span className="spacer" />
        <span className="net-chip"><i /> Stellar Testnet only</span>
        {signIn && <span className="wallet-slot"><WalletButton /></span>}
        <button ref={button} className="btn menu-btn" aria-expanded={open} aria-controls="mnav" onClick={() => setOpen(!open)}>{open ? "Close" : "Menu"}</button>
      </div>
      {open && (
        <div className="wrap"><nav id="mnav" className="mobile-menu" aria-label="Mobile">
          {([["/", "Home"], ...LINKS] as const).map(([h, l]) => <Link key={h} href={h} aria-current={active(p, h) ? "page" : undefined} onClick={() => setOpen(false)}>{l}</Link>)}
          {signIn && <div style={{ padding: "8px" }}><WalletButton /></div>}
        </nav></div>
      )}
    </header>
  );
}
