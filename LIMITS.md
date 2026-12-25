# Limits

What Clearing cannot do, what we have not tested, and what we got wrong. As of 24 December 2026.

## Do not use it with real money

- It runs on Stellar Testnet only. The code refuses other networks.
- Nobody independent has audited it.
- The last step of the proving keys for Private was made by one person. Whoever made them could forge a proof if they kept the secret. They are for a demo only. A real launch needs a ceremony with several independent people.
- Clearing a debt on Stellar does not by itself end it in law. Contracts, tax, accounting and insolvency need a lawyer in each country.

## What nobody has shown yet

- **No customers or pilots yet.** The companies in the demos are examples.
- In the film, waiting time is cut, some steps play faster, and the voice is from ElevenLabs.
- The savings in the report are arithmetic on the list that you load. They are not a forecast.
- The replayed week of USDC shows payments, not debts. Most of its money moved between Binance and the issuer of USDC, and netting that one pair gives almost the whole saving.

## Standard

- **It often gives no extra benefit.** Simple netting clears as much when nobody is short of cash and nobody sets limits.
- **Size.** One settlement holds 16 companies and 27 debts for certain, and up to 32 debts when fewer companies pay. Stellar's limit on event data comes first, then the size of the transaction. That size has settled on Testnet itself. Larger networks have to be split, and each part is a separate settlement. Measurements: [docs/SCALE.md](docs/SCALE.md).
- For USDC the size check is up to 128 bytes too careful, so a few plans that would just fit are refused.
- **All-or-nothing debts.** The best plan is proven with up to eight of them. With more, Clearing never settles the plan.
- **Amounts are public.** Anyone can read who owes whom and how much.
- **Every company in the plan has to sign.** One that does not sign stops the settlement. No money moves, and a new plan can leave it out.
- The issuer of the token can freeze an account. Then the whole settlement should fail. We have not tested that on Testnet.
- Records that nobody touches for about two months are archived by Stellar. Restoring one is untested on a real network.
- Each debt is registered with its own signature. This suits tens of debts, not thousands.

## Private

- **Exactly three companies in a circle**, one debt each.
- **The coordinator sees every amount.** Its browser makes the proof. Only the public sees nothing but the payments.
- The payments are public. In a circle of three they also show the differences between the cleared amounts.
- **Your limits are not published, but a public payment can equal one.** In the 240 example, Alpha pays at most 20, and its two public payments add up to 20.
- **The encrypted amounts and limits are stored on the public ledger.** Anyone who later gets a recipient's key can read them.
- The demo uses a test token, `CLRTEST`. One round was settled in Circle's Testnet USDC by a script with test keys, not with wallet extensions.
- **A link that shows one debt is a secret.** Anyone who has it can read that amount, and it cannot be taken back. The Testnet server that answers the check also sees the amount. The answer is what was left when the round settled, not what was paid later.
- **Whole tokens only.** Each debt is a whole number from 1 to 1,000,000. No cents.
- **Each company declares its own balance and reserve.** The proof uses those numbers, but the contract does not compare them with the live balance. If a company that pays holds too little, the whole settlement reverts and no money moves.
- **It takes many confirmations.** Each company confirms five things, so a round takes 15.
- A company that never signs can stall a round until it expires. No money moves.
- What stays open after a round cannot be carried into the next round in a provable way yet. After the 240 example Alpha still owes Bravo 20 and Bravo still owes Charlie 10, but Charlie owes Alpha nothing. That is no longer a circle, so another private round needs a new debt from Charlie to Alpha. (In the code and the evidence the companies are A, B and C.)
- We have not tested what the page does if Stellar has archived its contracts. A check on every push fails if their storage runs low.

## Wallets and browsers

- Only Varial (formerly Freighter) was tested, on a computer. Phones can use the demos, but we have not tested a phone wallet.
- Two accessibility tests, `app-a11y.cjs` and `keyboard.cjs` in `apps/web/qa/`, need a signed-in test wallet that is not in this repository, so they do not run on every push. The other pages are checked.
- You have to trust your wallet to show what you sign, and your browser not to be infected.

## Running the service

- The site and the API run on free plans of Vercel and Cloudflare. The solver was tested with bursts of 60 requests, not with many users for a long time.
- A company sees plans made by another organisation only while that organisation shares them. If it leaves the shared network, those settlements also leave its next statement. They stay on Stellar.
- Everyone who comes through the website shares the same request limits, such as 30 sign-ins and 60 plans a minute, because the API sees the address of the web host and not of the visitor.
- The site does not send a Content-Security-Policy header yet. A session made on one of our two sites is not refused when a request names the other one; browsers do not send the cookie across, and any other site is refused.
- The API stops some scheduled jobs when the free plan's limits are reached. On 21 to 22 December this happened to 1 of 1,440 jobs on the main API and to 50 of 1,440 on the sandbox. The cause was one call that downloaded a whole ledger. The fix is in this repository.
- `/v1/health` on the main API reports one recorded difference. It is from 14 December, is resolved, and is kept on purpose.
- Stellar's RPC servers forget a transaction after about a week. Our checks then use Horizon, which keeps all of them, but the published npm packages cannot do that yet. Testnet itself is reset from time to time. That is why the raw results are saved in `evidence/`.

## What we got wrong, and corrected

- Our page listed every limit as hidden. A limit is not published, but a public payment can equal one, so someone may guess it.
- We said 32 debts fit in one settlement, then 31. The measured number is 27: we had not measured event data.
- We estimated that signing a hash of the plan would allow 49 companies. It would not, because the event data stays the same.
- We gave 9.52 XLM as the cost of a private settlement. That was an estimate. The normal cost is 0.08 to 0.12 XLM, and about once a month one settlement also pays 8.27 XLM of storage rent.
- The API called it a gap in its records when one of Testnet's servers was a single ledger behind. Nothing was lost.
