# Reactive PegPulse

**English** · [简体中文](README.zh-CN.md)

**One USDC buys only 0.9930 USDT. If you were on call for a community treasury, would you wake a colleague?** PegPulse lets you trace the quote to an alert, compare independent market prices, and choose whether to escalate, keep monitoring, or request another check. The next volunteer gets your reason, the next check, and the receipts.

**[Watch the on-call treasury demo · 2:12](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/video/one-lookup/PegPulse-One-Lookup.mp4)** · [Try the treasury desk](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/review/index.html?lang=en&view=lookup#lookup) · [Match the three receipts](track3/PROOF.md)

**Try it with one price missing.** Give the agent zero lookups, then one. It checks Bitstamp for USDC/USD and records why. The $0.999870 close, 12 seconds before the test alert, changes the model’s recommendation from withheld to monitor. A failed request spends the slot. You can leave your own decision for the next shift.

Sunshine · Sunshine Swarm Superintelligence (3S) Lab · Reactive Builder Camp 2026 · Track 3, Reactive Meets AI

<picture>
  <source media="(max-width: 860px)" srcset="track3/visual/hero/mobile.svg">
  <img src="track3/visual/hero/desktop.svg" width="100%" alt="The 0.9990 USDC/USDT control stayed on Ethereum Sepolia. The 0.9930 test quote crossed the 50 basis point threshold, Reactive Lasna requested a callback, and Base Sepolia recorded one alert. The original run withheld its score. An observed market replay recommended continued observation.">
</picture>

In the signed test, an Ethereum Sepolia contract supplied two simulated quotes. Reactive subscribed to its events and evaluated the threshold on Lasna. The 0.9990 control stayed quiet. The 0.9930 quote triggered one Base Sepolia alert. A price oracle supplies an observation. Reactive subscribes to the event and initiates the callback.

[Contracts, deployment and reproduction](track3/README.en.md) · [Market evidence and evaluation](track3/evidence/market/README.md) · [MIT project license](track3/LICENSE) · [DoraHacks submission fields](assignments/hackathon-submission.en.txt)

[Demo Day presentation and simulated Q&A · one 4 min 40 sec recording](track3/demo-day/README.en.md) · [Download the slides](track3/demo-day/Reactive-PegPulse-Demo-Day.en.pptx) · [English transcript](track3/demo-day/script.en.md)

On November 27, 2026, Sunshine signed six testnet transactions. The 0.9990 control quote stayed on the source chain. The 0.9930 quote triggered one alert on Base. The original run withheld its score. When replayed with independently archived Bitstamp, Coinbase and Binance prices from before the event, the frozen model recommended **continue observing**. On 208 historical crossings with complete follow-up, the model referred 200 cases, including 10 short-lived moves. It assigned three persistent moves to observation and withheld judgment on one more.

When a reference price is missing, the reviewer can request an independent check and hand the next shift a record of the decision, price timestamps and three receipts. Three AI reviewers exercised the desk and returned for two retests. [See their five historical cases and the fixes](track3/evidence/ai-review/README.md)

[Follow the quote into human review](track3/README.en.md#from-quote-to-human-review) · [Portrait cover for phones](track3/visual/hero/mobile.svg)

<details>
<summary>Watch the local three-chain replay (2 min 30 sec, Chinese captions)</summary>

![Local replay of the threshold, three transaction receipts and review decision](track3/video/demo.gif)

[Audio, captions and stills from the local replay](track3/video/README.md) · [MIT license for the project code](track3/LICENSE)

</details>

<a id="训练营作业"></a>

## Camp assignments

Sunshine’s field notes, exercises and submission evidence for Reactive Builder Camp 2026.

- [Participant handbook](docs/handbook.en.md)
- [Day 0 · Test wallet, Foundry and lREACT](assignments/d0-environment-setup.en.md) · [Submission text](assignments/d0-environment-setup-submission.en.txt)
- [Day 1 · A cross-chain stablecoin price alert](notes/d1-use-case.en.md)
- [Day 2 · Understand Lasna fees](assignments/d2-lasna-fees.en.md)
- [Day 3 · Watch Sepolia token transfers](assignments/d3-sepolia-transfer-monitor.en.md) · [Submission text](assignments/d3-sepolia-transfer-monitor-submission.en.txt) · [Browser walkthrough](experiments/sepolia-transfer-monitor/README.en.md)
- [Day 4 · Trace a cross-chain callback](assignments/d4-cross-chain-callback.en.md) · [Submission text](assignments/d4-cross-chain-callback-submission.en.txt) · [Browser walkthrough](experiments/cross-chain-callback/README.en.md)
- [Day 5 · Stop after two Cron100 callbacks](assignments/d5-cron100.en.md) · [Submission text](assignments/d5-cron100-submission.en.txt) · [Reproduction guide and fee flow](experiments/cron100/README.en.md)
- [Day 6 · Project direction and evidence plan](assignments/d6-project-direction.en.md)
- [Automation safeguards](track3/README.en.md#automation-safeguards) · [Foundry screenshot](track3/evidence/forge-guards.png) · [Failure and recovery](track3/README.en.md#failure-and-recovery) · [Submission text](assignments/automation-guards-submission.en.txt)
