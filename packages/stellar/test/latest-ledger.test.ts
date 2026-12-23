import { describe, it, expect } from "vitest";
import { Chain } from "../src/client";

describe("latestLedger", () => {
  it("never asks for the whole ledger just to learn its number (over 1 MB to decode; it stopped the scheduled Worker runs)", async () => {
    const asked: string[] = [];
    const chain = new Chain({ rpcUrl: "https://rpc.example", passphrase: "Test SDF Network ; September 2015" });
    (chain as any).server = { getHealth: async () => { asked.push("getHealth"); return { status: "healthy", latestLedger: 4242, oldestLedger: 1 }; }, getLatestLedger: async () => { asked.push("getLatestLedger"); return { sequence: 4242 }; } };
    expect(await chain.latestLedger()).toBe(4242); expect(asked).toEqual(["getHealth"]);
  });
});
