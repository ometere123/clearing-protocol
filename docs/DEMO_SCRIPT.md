# Demo film: 2 minutes 45 seconds

The voice stays in plain words. The names of the technology are on the screen. One moment carries the film: the public view beside the private view. 1920 × 1080, 30 frames a second, with captions.

| Time | Beat | Picture | On screen | Voice |
| --- | --- | --- | --- | --- |
| 0:00–0:09 | Hook | The number falls from 240 to 30, then the public view |  | Two hundred and forty of debt. Down to thirty, with twenty in cash. And the public never saw what anyone owed. |
| 0:09–0:23 | Problem | Maya and her two partners |  | This is Maya. She runs treasury at a payment company. She owes a partner one hundred. That partner owes a second partner eighty. And the second partner owes Maya sixty. |
| 0:23–0:36 | Before | The lines stop. The amounts are covered |  | Nobody can pay first, so everybody waits. Most of it could simply cancel. But someone has to see all the numbers, and nobody wants to publish what they owe. |
| 0:36–0:48 | The idea | The circle closes, and only two small payments remain |  | Clearing fixes that. It cancels what goes around in a circle, and the companies pay only the difference. Here it is, live on Stellar Testnet. |
| 0:48–1:04 | The round | Live site: debts, acceptance, limits | Encrypted in the browser | Each company enters what it owes. The other side confirms it. Then each one sets its limits: the most it will pay, and the least it must receive. Everything is encrypted before it is sent. |
| 1:04–1:13 | Trigger | Live site: one click on *Make the proof* |  | Now, one click. Maya's browser finds the plan that clears the most, and proves it. |
| 1:13–1:27 | **Aha** | Live site: both views, side by side | Proof checked on Stellar | Maya opened the round, so she sees every number. The public sees this. Two payments of ten. And Stellar checked the proof: within those limits, no other plan clears more. |
| 1:27–1:39 | Try to cheat | Live site: two attacks, both refused | Refused. No money moved. | Before it settled, we tried to cheat. We changed one payment. The contract refused. We left out one signature. Refused again. |
| 1:39–1:53 | Settled | The transaction on Stellar's explorer | One transaction | With all three signatures, it settles in one Stellar transaction. Everyone is settled together, or nothing happens. Nobody pays first, and nobody holds anyone else's money. |
| 1:53–2:23 | How it is built | Drawn: browser, sealed envelope, contract, Stellar | Soroban · Rust · Zero-knowledge proof (Groth16) · Stellar X-Ray (Protocol 25) and Protocol 26 | So, what is under the hood? Soroban smart contracts, written in Rust, and Stellar's new privacy tools. This year, an upgrade called X-Ray gave Stellar new tools to check zero-knowledge proofs. Think of a sealed envelope. Stellar can check that the answer is right, without opening it. So the amounts stay private, and the result can still be trusted. |
| 2:23–2:33 | Larger groups | Drawn: 16 companies, 27 debts | Standard mode · USDC on Testnet | For bigger groups, there is Standard mode. It settled sixteen companies and twenty-seven debts at once, with public amounts. |
| 2:33–2:45 | Close | The name and the address | Live on Stellar Testnet | Clearing is for payment companies and Stellar anchors. It is on Stellar Testnet today. Settle your own round. You don't need a wallet. |

## The recording

- Every product screen is the live site, in one round, recorded on 24 December 2026: [`939f0404…`](https://stellar.expert/explorer/testnet/tx/939f0404d7948eb79db3e882c079dd8d6e4bef847889b16e2e1bc4d72bba86dd). Waiting time is cut. A second full take, [`9551f8ee…`](https://stellar.expert/explorer/testnet/tx/9551f8eec19379113689a271ab19f85b0d9ef4b18d6f357d13409cab9ffcd4fd), is not used.
- The film tells Maya's story. Maya's company is not a customer, and there are no customers yet: [README](../README.md).
- The film says that Clearing is on Testnet. That it is not audited is in the README, on the site and in [LIMITS.md](../LIMITS.md).
- Nothing says "first", nothing calls a lower payment a saving, and nothing suggests that Stellar stores no encrypted data.
- What is recorded and what is drawn: [submission/media](submission/media/README.md).
