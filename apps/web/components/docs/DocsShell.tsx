"use client";
import Link from "next/link";
import { LINKS } from "@/components/SiteNav";
import { Wordmark } from "@/components/Wordmark";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from "react";
import type { NavGroup } from "@/lib/docs/content";
import { PAGES } from "@/lib/docs/pages";
import { LANGS, type Lang } from "@/lib/docs/examples";

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "curl", setLang: () => {} });
export const useLang = () => useContext(LangCtx);

interface Hit { title: string; section: string; href: string; kind: string; snippet: string }
function Search({ section, onClose }: { section: string; onClose: () => void }) {
  const [q, setQ] = useState(""); const [idx, setIdx] = useState<Hit[] | null>(null); const [err, setErr] = useState(""); const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null); const dlg = useRef<HTMLDivElement>(null);
  useEffect(() => { input.current?.focus(); fetch("/docs-index.json").then((r) => r.json()).then(setIdx, () => setErr("The search index could not be loaded.")); }, []);
  const hits = useMemo(() => {
    const t = q.toLowerCase().split(/\s+/).filter(Boolean); if (!idx || !t.length) return [];
    return idx.map((h) => { const ti = h.title.toLowerCase(), sn = h.snippet.toLowerCase(); let s = 0; for (const w of t) { if (ti.includes(w)) s += ti.startsWith(w) ? 6 : 4; else if (h.href.toLowerCase().includes(w)) s += 2; if (sn.includes(w)) s += 1; else if (!ti.includes(w) && !h.href.toLowerCase().includes(w)) return { h, s: 0 }; } return { h, s }; })
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s || (a.h.section === section ? -1 : 1)).slice(0, 12).map((x) => x.h);
  }, [q, idx, section]);
  useEffect(() => setSel(0), [q]);
  const go = (h: Hit) => { onClose(); location.assign(h.href); };
  return (
    <div className="dx-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dlg} className="dx-search" role="dialog" aria-modal="true" aria-label="Search the documentation"
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, hits.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); } if (e.key === "Enter" && hits[sel]) go(hits[sel]!); }}>
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search endpoints, contract functions, concepts, errors…" aria-label="Search" role="combobox" aria-expanded={hits.length > 0} aria-controls="dx-results" aria-activedescendant={hits[sel] ? `dx-r${sel}` : undefined} />
        <div id="dx-results" role="listbox" aria-label="Results" className="dx-results">
          {err && <p className="dx-empty" role="alert">{err}</p>}
          {!err && !idx && <p className="dx-empty" aria-busy="true">Loading index…</p>}
          {idx && q && hits.length === 0 && <p className="dx-empty">No results for “{q}”. Try an endpoint path, an error code or a contract function name.</p>}
          {idx && !q && <p className="dx-empty">Type to search {idx.length} indexed pages, endpoints and references. <kbd>↑</kbd><kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close.</p>}
          {hits.map((h, i) => (
            <a key={h.href + h.title} id={`dx-r${i}`} role="option" aria-selected={i === sel} className={i === sel ? "sel" : ""} href={h.href} onClick={onClose} onMouseEnter={() => setSel(i)}>
              <span className="k">{h.kind}</span><b>{h.title}</b><span className="s">{h.section}</span>
            </a>))}
        </div>
      </div>
    </div>
  );
}

/** The way back from the developer pages. It is only in the side menu, not in "previous" and "next". */
const ALL_DOCS: NavGroup = { title: "Docs", items: [{ href: "/docs", title: "All docs" }] };
const REFERENCE = "Reference";

export function DocsShell({ section, nav, children }: { section: "docs" | "developers"; nav: NavGroup[]; children: React.ReactNode }) {
  const path = usePathname() ?? "/"; const [drawer, setDrawer] = useState(false); const [search, setSearch] = useState(false);
  const [lang, setLangState] = useState<Lang>("curl");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem("clearing-docs-lang", l); } catch { /* ignore */ } }, []);
  useEffect(() => { try { const l = localStorage.getItem("clearing-docs-lang") as Lang | null; if (l && LANGS.some((x) => x.id === l)) setLangState(l); } catch { /* storage unavailable */ } }, []);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) { e.preventDefault(); setSearch(true); } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  // copy buttons inside rendered markdown
  useEffect(() => {
    const h = (e: MouseEvent) => { const b = (e.target as HTMLElement).closest("[data-copy]") as HTMLElement | null; if (!b) return; const code = b.closest(".codeblock")?.querySelector("code")?.textContent ?? ""; navigator.clipboard?.writeText(code).then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); }, () => { b.textContent = "Copy failed"; }); };
    document.addEventListener("click", h); return () => document.removeEventListener("click", h);
  }, []);
  const here = (g: NavGroup) => g.items.some((i) => path === i.href || path.startsWith(i.href + "/"));
  const part = (title: string, isOpen: boolean, inside: () => React.ReactNode) => (
    <div key={title} className="dx-group">
      <button className="dx-gt" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [title]: !isOpen })}><span>{title}</span><i aria-hidden="true">{isOpen ? "–" : "+"}</i></button>
      {isOpen && inside()}
    </div>);
  const group = (g: NavGroup) => part(g.title, open[g.title] ?? here(g), () => <ul>{g.items.map((i) => <li key={i.href}><Link href={i.href} aria-current={path === i.href ? "page" : undefined}>{i.title}{i.badge && <em>{i.badge}</em>}</Link></li>)}</ul>);
  return (
    <LangCtx.Provider value={{ lang, setLang }}>
      <div className="dx">
        <header className="dx-bar">
          <div className="dx-barin">
            <Link href="/" className="dx-brand" aria-label="Clearing home"><Wordmark /></Link>
            <nav className="dx-sections" aria-label="Primary">
              {LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={href === "/docs" ? (path === href ? "page" : "true") : undefined}>{name}</Link>)}
            </nav>
            <span className="spacer" />
            {section === "developers" && <span className="chip info dx-hide-s dx-hide-m" title="Documented API version">API v1</span>}
            <span className="chip warn" title="Every example runs against Stellar Testnet; test assets have no value">Testnet</span>
            <button className="btn dx-searchbtn" onClick={() => setSearch(true)} aria-label="Search (press slash or Ctrl K)">Search <kbd>/</kbd></button>
          </div>
          <div className="dx-subbar"><button className="btn dx-menu" aria-expanded={drawer} aria-controls="dx-nav" onClick={() => setDrawer(!drawer)}>{drawer ? "Close" : "Contents"}</button></div>
        </header>
        <div className="dx-grid">
          <nav id="dx-nav" className={`dx-nav ${drawer ? "open" : ""}`} aria-label={`${section === "docs" ? "Documentation" : "Developer"} navigation`}>
            {section === "docs" ? <>{PAGES.map(group)}{part(REFERENCE, open[REFERENCE] ?? nav.some(here), () => <div className="dx-sub">{nav.map(group)}</div>)}</> : [...nav, ALL_DOCS].map(group)}
          </nav>
          <div className="dx-main" id="dx-main">{children}</div>
        </div>
        {search && <Search section={section} onClose={() => setSearch(false)} />}
      </div>
    </LangCtx.Provider>
  );
}
