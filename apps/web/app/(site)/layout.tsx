import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";

/** Marketing environment: global site navigation, content, footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (<>
    <SiteNav />
    <main id="main">{children}</main>
          <footer className="footer">
            <div className="wrap grid g3">
              <div><strong style={{ color: "#fff" }}>Clearing</strong><p style={{ marginTop: 8 }}>Companies that owe each other cancel what they can and pay only the difference.</p><p style={{ marginTop: 8 }}>Stellar Testnet only. Test assets have no monetary value. Nothing here is financial, legal or tax advice.</p></div>
              <div className="stack" style={{ ["--gap" as any]: "8px" }}><Link href="/private">Try it</Link><br /><Link href="/private/recorded">Finished round</Link><br /><Link href="/private/check">Check one debt</Link><br /><Link href="/docs">Docs</Link><br /><Link href="/docs/limitations">What it cannot do</Link><br /><a href="https://github.com/ometere123/clearing-protocol">Source code</a></div>
              <div className="stack" style={{ ["--gap" as any]: "8px" }}><Link href="/demo">Larger groups: public amounts</Link><br /><Link href="/app">App for larger groups</Link><br /><Link href="/savings">Savings report: use your own debts</Link><br /><Link href="/lab">Lab: compare methods</Link><br /><Link href="/proof/latest">A settlement in Testnet USDC</Link><br /><Link href="/developers">For developers</Link><br /><a href="/release">Version</a></div>
            </div>
          </footer>
  </>);
}
