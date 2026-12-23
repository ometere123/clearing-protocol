import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";

export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (<><SiteNav /><main id="main"><div className="wrap" style={{ paddingTop: 48, paddingBottom: 96 }}>
    <h1 className="h2">This page does not exist</h1>
    <p className="lede" style={{ margin: "16px 0 24px" }}>The address may be mistyped, or the page has moved.</p>
    <Link className="btn btn-primary" href="/">Go to the first page</Link>
  </div></main></>);
}
