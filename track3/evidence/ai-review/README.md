# How AI reviewers changed the treasury desk

**English** · [简体中文](README.zh-CN.md)

Three AI reviewers independently examined the same signed USDC/USDT alert on November 30, 2026. They found that choosing **Escalate** in a synthetic scenario could produce feedback for the archived market scenario. At signing, the model had withheld its recommendation, yet choosing **Keep monitoring** could display agreement. Both errors changed the meaning of the reviewer’s decision. The desk now ties a choice, its optional reason and its downloadable handoff to the exact evidence on screen. [Open the signed alert](../../PROOF.md) · [Inspect three downloaded handoffs](example-handoffs.json)

## What the reviewers did

The three AI sessions took the roles of a treasury risk reviewer, an on-call operator and a Chinese-speaking evidence analyst. Each first committed five decisions using case-time market observations. They then exercised the English or Chinese public interface in Chromium, working independently of one another. The same three reviewers returned twice to test their findings. A fourth AI session tested browser behaviour separately. These were role prompts from the same assistant model family. Human participants in this exercise numbered **zero**. [Original interface](https://github.com/sunshineluyao/reactive-builder-camp-2026/tree/1a3bc1eb5ad94427f237bafd28af6b3a6cd77f04/track3/review) · [Case inputs, decisions and issue record](review.json) · [Independent browser check results](browser-checks.json)

| What failed | What changed | What was checked |
|---|---|---|
| A choice could use the wrong scenario’s recommendation. | Feedback uses the active packet. The desk distinguishes agreement, override, a request for verification and model abstention. | All three saw synthetic escalation agree with the synthetic recommendation. Choosing monitoring at signing correctly showed that the model had withheld judgment. |
| A missing price left the reviewer with only two actions. | **Request an independent check** names the missing USD reference, required observation window and missing pair history. | At signing it requested both USD prices. In the partial synthetic example it requested the missing USDT/USD reference. |
| A second operator could not recover the first operator’s reasoning. | A local JSON handoff carries the action, optional reason, next check, event ID, all three receipt coordinates, evidence provenance and source times. | Reviewers downloaded signing, archived and synthetic records. On return to a case, its own note and action reappeared. The original runtime reason is preserved alongside the clearer absence reason. |
| Finishing an older import could overwrite a newer choice. Long reasons could be cut off in print. | Later operator input takes precedence. Printed reasons expand to their full length. | A separate browser review checked out-of-order imports, a 320-pixel screen, and English and Chinese PDF output including all six test lines, three transaction hashes and the full event ID. |

## Where the AI reviewers disagreed

The following cases come from the published Kraken, Bitstamp and Coinbase archives. The historical cards excluded subsequent prices and the model recommendation. The desk policy was to escalate a move expected to remain more than 50 basis points from parity in the same direction on at least three of the next five minute closes. **Verify** means requesting a further check. It is a decision to follow up, and is counted separately from escalation and observation.

| UTC closing time | Pair price | Treasury risk AI | Operations AI | Evidence AI | Frozen model | Later closes beyond band |
|---|---:|---|---|---|---|---:|
| Mar 13, 2023 · 13:00 | 0.9892 | Escalate | Escalate | Escalate | Escalate | 5/5 |
| Mar 14, 2023 · 13:42 | 0.9945 | Escalate | Observe | Observe | Observe | 2/5 |
| Mar 14, 2023 · 13:51 | 0.9945 | Verify | Verify | Verify | Observe | 4/5 |
| Mar 15, 2023 · 13:16 | 0.9947 | Escalate | Escalate | Escalate | Escalate | 0/5 |
| Mar 12, 2023 · 13:44 | 0.9569 | Escalate | Escalate | Escalate | Insufficient evidence | 5/5 |

Two identical quotes led to different choices. On the later 0.9945 quote, the USDC/USD reference was a minute old and every reviewer requested verification. Every reviewer also escalated the 0.9947 case, which faded. These five cases were deliberately selected to exercise difficult decisions. Their outcomes describe subsequent prices. Human time saved, adoption and financial outcomes are still unmeasured. [Full seven-window comparison](../market/README.md)

## Repeat the checks

From `track3/`, run `python3 -m http.server 8080`, open `/review/?lang=en` or `/review/?lang=zh`, and select **Evidence at signing → Request an independent check → Download decision handoff**. Switch to the archived prices, override the model, record a reason, then return to the signing view. Each view retains its own decision while the page is open. Download before refreshing or switching languages.

The [browser regression tests](../../tests/review_workflow.py) use local market and receipt fixtures. After installing Python Playwright and Chromium, run `python3 tests/review_workflow.py`. You can point `PEGPULSE_CHROMIUM` at an installed Chromium executable. The original signed alert and the model’s market decision can still be reproduced with `python3 scripts/market_evidence.py`.
