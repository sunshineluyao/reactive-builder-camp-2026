# PegPulse on treasury duty · 财库值班实录

[Play the 1 min 37 sec film · 播放短片](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@ec11cc87102343a63a666d7f7fc7870005bdb47d/track3/video/treasury-replay/PegPulse-Treasury-Replay.mp4)

One USDC buys 0.9930 USDT. Would you wake the next treasury volunteer? Follow a signed test quote from Ethereum Sepolia through Reactive Lasna to a Base Sepolia alert, then use the PegPulse review desk to decide what to hand to the next shift.

财库值班时，一个模拟报价显示 1 USDC 只能换到 0.9930 USDT。现在要不要叫醒另一位同事？这段实录沿着三笔公开的测试网交易追到告警来源，再打开值班台，核对同期行情，给下一班留下处理理由。

## Follow the recording · 分段观看

| Time | On screen | 画面 |
| --- | --- | --- |
| 0:00 | A volunteer faces a decision about an unusual quote. | 财库值班员看到异常报价。 |
| 0:09 | The signed control quote of 0.9990 stays inside the 50 basis point band. The test quote of 0.9930 crosses it. | 对照报价 0.9990 在阈值内，模拟报价 0.9930 偏离 70 个基点，越过 50 个基点的阈值。 |
| 0:24 | Reactive evaluates the event on Lasna. Reactscan shows the callback transaction hash. | Lasna 上的 Reactive 合约判断是否越界，Reactscan 给出回调哈希。 |
| 0:37 | Base records the alert. Its event carries the source transaction hash and source log index 2. | Base 写入告警，事件中保存了源交易哈希与源日志序号 2。 |
| 0:55 | The model withholds its score when both dollar prices are missing. The reviewer requests independent evidence. | 签名时缺少两种代币的美元价格，模型暂缓评分，值班员可要求独立核验。 |
| 1:11 | An archived market snapshot supports continued observation. The reviewer downloads the handoff. | 在回放中补入事前的行情快照后，模型建议继续观察。值班员记录理由，导出交接单。 |

## Match the receipts · 核对回执

The three transactions have distinct hashes. Reactscan shows the destination transaction. In Base log 0, compare the indexed source hash and the first data word (source log index 2) with the original Sepolia event. The source and Lasna blocks show 13:38:12 UTC, and the Base block shows 13:38:14 UTC on 27 November 2026.

| Network | Event | Public transaction |
| --- | --- | --- |
| Ethereum Sepolia | PriceObserved | [0xd97a9579a96a20c9868dd7f759079975e2ff1603eb903e42d3fd5ddfbbcc6604](https://sepolia.etherscan.io/tx/0xd97a9579a96a20c9868dd7f759079975e2ff1603eb903e42d3fd5ddfbbcc6604) |
| Reactive Lasna | QuoteRouted and callback request | [0x63639779506a135ff8cba06c4d8aff5230d029aed5dc781f8f902868f54e8d27](https://lasna.reactscan.net/tx/0x63639779506a135ff8cba06c4d8aff5230d029aed5dc781f8f902868f54e8d27) |
| Base Sepolia | PriceDeviation | [0x5e2a48caaf7ab64dd3f25c4f4b804cf30d09aabc6f885efb44033b91ce3ce602](https://sepolia.basescan.org/tx/0x5e2a48caaf7ab64dd3f25c4f4b804cf30d09aabc6f885efb44033b91ce3ce602) |

[Signed control quote · 对照报价](https://sepolia.etherscan.io/tx/0x33ce718f56820da45bf4fd48b2534df5dc199d89a5214d709187d22db9c622de) · [Proof and market sources · 核验材料](../../PROOF.md) · [Open the interactive desk · 打开值班台](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/939e224e32dd79ad36a7fa6fd7d89586e6b0a31a/track3/review/index.html?lang=en)

## Recording and access · 录制与字幕

Playwright drove Chromium through the public explorers and the PegPulse review desk, including its JSON download. The film replays the project's signed testnet transactions. The on-call volunteer is a demonstration role. Piper provides stock synthetic English narration. Pillow and FFmpeg add highlights and visible English and Chinese captions. The final QR opens the public proof page.

录屏展示了真实的浏览器页面与导出操作，模拟的是报价和财库值班情境。英语为合成旁白，片内自带双语字幕，即使静音也可观看。片尾二维码可打开公开核验页。

[English captions](treasury-replay.en.srt) · [中文字幕](treasury-replay.zh.srt)

Sunshine · Sunshine Swarm Superintelligence (3S) Lab
