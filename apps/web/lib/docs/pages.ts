/** Every page that is not an article, in the three groups that the Docs front page and its side menu both show. */
export const PAGES: { title: string; items: { href: string; title: string; says: string }[] }[] = [
  { title: "Private rounds", items: [
    { href: "/private", title: "Try it", says: "Settle a round yourself. You need no wallet." },
    { href: "/private/recorded", title: "Finished round", says: "Look at a round that already settled." },
    { href: "/private/check", title: "Check one debt", says: "Open a private link and let Stellar confirm the amount." },
  ] },
  { title: "Larger groups, with public amounts", items: [
    { href: "/demo", title: "Calculator", says: "Change the debts and limits of an example, and see the best plan." },
    { href: "/savings", title: "Savings report", says: "Load your own past debts. The file stays in your browser." },
    { href: "/proof/latest", title: "A finished settlement", says: "Check a real settlement in Testnet USDC." },
    { href: "/lab", title: "Lab", says: "Compare Clearing with simpler methods." },
    { href: "/app", title: "App", says: "Record debts with your partners and settle them. You need a wallet." },
  ] },
  { title: "For developers", items: [
    { href: "/developers", title: "Start building", says: "Use Clearing from your own code." },
    { href: "/developers/api/system", title: "API reference", says: "Every request and answer." },
    { href: "/developers/playground", title: "Playground", says: "Send a request from this site." },
  ] },
];
