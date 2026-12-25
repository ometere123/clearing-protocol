import { COMPANIES } from "@/features/private-round/lib/names.ts";

const NAMES: Record<string, string> = { A: COMPANIES[0], B: COMPANIES[1], C: COMPANIES[2], D: "Delta", E: "Echo" };
/** What a page calls a company of the sample data. The data, the proofs and the evidence keep the letter. Any other name or address stays as it is. */
export const company = (id: string): string => NAMES[id] ?? id;
