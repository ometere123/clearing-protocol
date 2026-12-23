import { RecordedRound } from "@/features/private-round/RecordedRound";

export const metadata = { title: "A recorded private round", description: "A private round that settled on Stellar Testnet earlier. Read-only: nothing here signs or sends." };
export default function Page() { return <RecordedRound />; }
