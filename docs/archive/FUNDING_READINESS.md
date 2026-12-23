# Funding and hackathon readiness

## Full Orbit — current target

This section records public event information checked on 2026-12-19. It is not an application and no submission was made.

- Official details: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
- Official rules: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules
- Close date: **December 29, 2026**. The rules make the live event-page countdown authoritative for the exact time; the rules/detail text exposes the date only. Live access is currently blocked by a human-verification challenge, so the exact cutoff time is **not verified**. A 20:00 UTC figure in an earlier repository note is unverified and must not be treated as official. The owner must read the countdown in a normal browser before submitting.
- Requirements: public open-source source repo and clear README; working Stellar Testnet or Mainnet project with contract IDs or transaction hashes; clear setup/run instructions or live link. Demo video optional.
- Rubric: working product 30; innovation 25; market fit 25; code quality 20. Event says judges score only work done during submission period and award ties by working-product score. Claims judges cannot confirm count as not done.
- Rules include eligibility/location/sanctions conditions, original-work/IP requirements, one prize per project, identity screening and tax/payment verification for a payee. Owner should review full current rules; this document is not legal or tax advice.
- The official detail page lists a $10,000 pool and the 10 prize tiers. Prize opportunity is not revenue or traction.

## Readiness snapshot

| Area | Status | Evidence / unresolved work |
|---|---|---|
| Public repo and clear product README | Verified at baseline | README has users, why Stellar, honest limits and judge path. |
| Runnable demo | Documented; rerun required on current HEAD | `pnpm install && pnpm demo`; judge path and live site are documented. |
| Stellar proof | Existing Testnet references and public transaction hashes | Verify current contract/transaction details independently; no Mainnet. |
| Video | Existing 1:34 1080p narrated product video and vertical cut with captions; fresh `/demo`, `/lab`, receipt and Testnet explorer captures in `evidence/video/2026-12-19/` | New route clips are engineering evidence with no narration; the previously recorded promo remains dated separately. Optional under event rules. |
| Market fit | Unvalidated | No interviews, customers, pilots, or external beta. |
| Code quality | Strong automated evidence, but current SHA needs fresh verification | Prior CI records are not a substitute for checks on final submission commit. No independent audit. |
| Operations | Partially verified | Live health was okay. One retained historical divergence record was traced to an earlier state; current projection version/remaining match the later indexed discharge event. Fresh contract-state read not performed. |
| Submission | Not submitted | Owner must verify eligibility, event countdown, final form and authorize submission. |

## Provenance and judging boundary

The event rules state that only work done during the submission period is scored. The factual development record and originality disclosure are in [`docs/submission/ORIGINALITY_AND_TIMELINE.md`](submission/ORIGINALITY_AND_TIMELINE.md) and Git history. At the previous baseline, history included 77 commits after the stated December 14 16:00 UTC opening and the initial commit before that opening. Describe in-window work accurately; do not imply pre-window commits were created in-window. Owner should resolve any interpretation questions with the organizer through official channels before submission.

## SCF

No SCF application is being submitted. Future funding preparation should wait for market validation and external security review; recheck current SCF Build Award requirements, scope, eligible expenses and milestones at that time. Do not reuse hackathon rubric as SCF criteria.
