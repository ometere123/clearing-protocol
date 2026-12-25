import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SessionProvider } from "@/components/Session";

// The share picture is app/opengraph-image.png; scripts/share-picture.mjs draws it.
export const metadata: Metadata = {
  metadataBase: new URL("https://the-clearing-protocol.vercel.app"),
  openGraph: { siteName: "Clearing", type: "website" }, twitter: { card: "summary_large_image" },
  title: { default: "Clearing: settle debts in a circle without publishing the amounts", template: "%s · Clearing" },
  description: "Three companies settle their debts. Stellar verifies that it was the best possible deal, without seeing what they owed. Stellar Testnet only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
