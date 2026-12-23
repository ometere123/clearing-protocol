# Clearing beta: participant onboarding package (ready to send)

Send each participant this whole document plus their one-page assignment from `docs/beta/ASSIGNMENTS.md` (Exercise 1: three people; Exercise 2: five or six; Exercise 3: ten). Participation is free. This is an experimental **Stellar Testnet** research project: nothing here has real value and nothing is audited for real funds.

**Hard rules, for everyone:** you control your own wallet. Nobody on the Clearing team will ever ask for your secret key, recovery phrase or a screenshot of either, and you must never share them. Use a brand-new wallet created only for this test. Never import a wallet that holds real money. Public keys (`G…`) and transaction hashes are safe to share.

## Before you start (about 20 minutes)
1. **Install Varial** (the wallet formerly called Freighter) from the official links at `docs.varialwallet.com` (Chrome Web Store or Firefox add-ons). Use a desktop browser. Do not install any other extension for this test.
2. **Create a new wallet** inside Varial, write your recovery phrase on paper for yourself only, and switch the network to **Testnet**.
3. **Fund it with free test XLM:** open `https://clearing-web.vercel.app/app`, choose **Connect wallet**, approve the connection and the sign-in message, then open **Wallet** and press **Fund with Friendbot**. (Alternatively `https://friendbot.stellar.org/?addr=<your G… address>`.)
4. **Add the USDC trustline:** on the **Wallet** page choose **Add trustline** and approve it in Varial. The asset is Circle's Testnet USDC (code `USDC`, issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`).
5. **Get test USDC:** use Circle's official faucet at `https://faucet.circle.com` (choose Stellar Testnet and paste your public address). If it is rate limited, wait and retry; do not try to get around the limit. Ask the organizer for the documented DEX route if you stay blocked. You need at least 100 test USDC.
6. **Send the organizer** your public address (`G…`) and your assigned business name. Nothing else.

## Your session
1. **Create your organisation** in Clearing with the business name you were assigned. Copy your organisation id (`org_…`) from **Networks** and send it to the organizer.
2. **Accept the network invitation** the organizer sends you (Networks → Accept).
3. **Register only obligations you are owed.** On **Obligations** choose **Register obligation**, enter the debtor's public address, a reference and the amount from your assignment. **Accept** the obligations where you are the debtor (the row says *Needs your acceptance*).
4. **Set your liquidity limits** on **Liquidity** exactly as in your assignment (spend cap, minimum receipt; reserve 0).
5. **Settlement.** The organizer builds the plan in **Engine**. Open it from your **Inbox**, press **Verify independently** (your browser re-checks the certificate), read the plan, and approve **only your own authorization** in Varial. You should see the expected totals from your assignment.
6. **Proof.** Download the proof bundle from the settlement page, then verify it yourself:
   `npx @clearing-stellar/cli@testnet verify-bundle <file> --online` — you should see `EXECUTION_VERIFIED`. (Needs Node 20, 22 or 24.)
7. **Questionnaire** (below) and bug reports.

## If something goes wrong
- **Reload the page.** Sign-in survives a reload.
- **You declined a signature:** nothing changed; retry.
- **The plan expired:** ask the organizer to prepare a new approval; old authorizations are refused (`PLAN_EXPIRED`) and a new request works.
- **A CSV import stopped:** a banner offers to resume; rows already registered are not signed again.
- **The app says your wallet account differs from the signed-in account:** switch back in Varial, or sign out and in again.
- **Faucet or Friendbot unavailable:** wait and retry later.

## Questionnaire (after each exercise)
1. Could you complete it without help? (yes / with hints / no). Where did you get stuck?
2. How clear was it what you were authorizing before you signed? (1–5)
3. Did the amounts, limits and outstanding balances match your expectation? What surprised you?
4. Did anything feel unsafe or confusing in the wallet prompts?
5. Which screen or document was missing?
6. Would a business like yours use multilateral clearing? What would block it? *(Answer separately as a usability tester, or as a prospective customer if that is your role: say which.)*

## Report a bug
Open an issue at `https://github.com/ometere123/clearing-protocol/issues` or send the organizer: browser and Varial version, exercise number, steps, expected versus actual, any Testnet transaction hash, and a screenshot with nothing secret in it.

## Consent
"This is an experimental Stellar Testnet research project. You will use a new Testnet wallet with no real value. Your feedback may be summarized anonymously. You may stop at any time. We will never ask for your secret key."

---
**For the organizer:** classify each person as *usability tester* or *prospective commercial customer* and report them separately in `docs/beta/RESULTS_TEMPLATE.md`; record negative feedback verbatim; publish nothing that was not observed. No beta results exist yet.
