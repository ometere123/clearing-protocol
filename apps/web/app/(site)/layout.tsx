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
              <div className="stack" style={{ ["--gap" as any]: "8px" }}><Link href="/private">Private: hidden amounts</Link><br /><Link href="/private/recorded">A finished private round</Link><br /><Link href="/demo">Standard: public amounts</Link><br /><Link href="/lab">Lab: baselines, frontier, checker</Link><br /><Link href="/savings">Savings report: use your own debts</Link><br /><Link href="/proof/latest">Latest Testnet proof</Link></div>
              <div className="stack" style={{ ["--gap" as any]: "8px" }}><Link href="/developers">Developers: API, SDK, CLI</Link><br /><Link href="/docs">Product docs and known limitations</Link><br /><a href="https://github.com/ometere123/clearing-protocol">Source</a><br /><a href="/release">Release id</a></div>
            </div>
          </footer>
  </>);
}
