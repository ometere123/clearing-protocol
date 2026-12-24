import { CheckDebt } from "@/features/private-round/CheckDebt";

export const metadata = { title: "Check one debt", description: "Open a private link to one remaining debt. A contract on Stellar Testnet confirms it, and the rest of the round stays hidden." };
export default function Page() { return <CheckDebt />; }
