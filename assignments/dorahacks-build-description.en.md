## Would you wake the treasury team over one quote?

A community treasury volunteer sees a test quote of **0.9930 USDT for 1 USDC**. Has either coin slipped against the dollar? Reactive PegPulse helps the volunteer check before paging the next shift.

[Watch the 2:12 demo](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/video/one-lookup/PegPulse-One-Lookup.mp4) · [Try the treasury desk](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/review/index.html?lang=en&view=lookup#lookup) · [Inspect the three receipts](https://github.com/sunshineluyao/reactive-builder-camp-2026/blob/main/track3/PROOF.md)

### How one quote becomes a cross-chain alert

1. **Publish on Ethereum Sepolia.** QuoteSource acts as the test oracle. Its **0.9990** control quote stays inside the 50-basis-point band. [Source receipt for the 0.9930 trigger](https://sepolia.etherscan.io/tx/0xd97a9579a96a20c9868dd7f759079975e2ff1603eb903e42d3fd5ddfbbcc6604)
2. **Evaluate on Reactive Lasna.** ReactiveAlert subscribes to QuoteSource. The **0.9930** quote falls 70 basis points below parity, triggering a callback. [Reactive transaction](https://lasna.reactscan.net/tx/0x63639779506a135ff8cba06c4d8aff5230d029aed5dc781f8f902868f54e8d27)
3. **Record on Base Sepolia.** AlertSink writes one alert. **Base log 0** identifies the original Sepolia transaction and its **source log index 2**. [Callback receipt](https://sepolia.basescan.org/tx/0x5e2a48caaf7ab64dd3f25c4f4b804cf30d09aabc6f885efb44033b91ce3ce602)

### What changes with one price lookup?

At signing, both dollar prices were missing. Replay the same alert with market observations recovered later.

- **Zero lookups.** Hide USDC/USD. The score stays withheld.
- **One lookup.** The agent selects Bitstamp and records why. Its USDC/USD close was **$0.999870**, 12 seconds before the alert. With USDT/USD and the pair history already available, the frozen neural network recommends **keep monitoring**.
- **An unresolved price.** Hide both prices or simulate an outage. One attempt uses the allowance. If a price is still missing, the model withholds its score.

### What the next shift receives

The volunteer can **escalate**, **keep monitoring**, or **request an independent check**. The handoff includes their decision, reason, lookup record and three receipts. The bilingual desk supports archived or directly queried exchange data. Reviewing requires no wallet.

### Implementation and verification

Foundry tests the Solidity contracts. Browser JavaScript selects evidence and runs inference. Python independently checks receipts and reconstructs market inputs. Tests cover successful lookups, source failures and the one-request limit. **Sunshine** signed the testnet transactions. AI tools assisted with code, tests, documentation and narration. The film shows scripted reviewer choices.
