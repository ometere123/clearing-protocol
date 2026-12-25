import { RecordedRound } from "@/features/private-round/RecordedRound";

export const metadata = { title: "Finished round", description: "A private round that settled on Stellar Testnet earlier. Nothing here signs or sends." };
export default function Page() { return <RecordedRound />; }
