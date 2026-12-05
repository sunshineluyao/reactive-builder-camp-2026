# Reactive PegPulse 三笔回执复核一条告警

[English](PROOF.md) · **简体中文**

**看到 0.9930 的报价，要通知财库吗？** Base 写入一条告警。签名时没有足够行情，模型暂缓评分。回溯同一时点的真实行情后，模型建议**继续观察**。报价由测试合约模拟，三笔交易均在公开测试网完成。

[观看财库值班录屏 · 2 分 12 秒](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/video/one-lookup/PegPulse-One-Lookup.mp4) · [打开交互值班台](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/review/index.html?lang=zh&view=lookup#lookup)

| 2026 年 11 月 27 日（UTC） | 链上发生了什么 | 回执 |
|---|---|---|
| 13:38:12 · Ethereum Sepolia | QuoteSource 发布 0.9930 USDT/USDC 的报价，源日志序号为 2。 | [PriceObserved](https://sepolia.etherscan.io/tx/0xd97a9579a96a20c9868dd7f759079975e2ff1603eb903e42d3fd5ddfbbcc6604) |
| 13:38:12 · Reactive Lasna | ReactiveAlert 识别发布者和 70 个基点的偏离，去重后请求回调。 | [QuoteRouted](https://lasna.reactscan.net/tx/0x63639779506a135ff8cba06c4d8aff5230d029aed5dc781f8f902868f54e8d27) |
| 13:38:14 · Base Sepolia | AlertSink 写入告警，记录源交易及源日志序号。 | [PriceDeviation](https://sepolia.basescan.org/tx/0x5e2a48caaf7ab64dd3f25c4f4b804cf30d09aabc6f885efb44033b91ce3ce602) |

事件 ID 以 `0x38b66270` 开头，以 `d38ac554` 结尾。Base 回执中事件自身的日志序号是 **0**，事件内容记录的**源**日志序号是 **2**。[完整事件 ID、合约地址与原始回执](evidence/public-run.json)

在录像 0:37 暂停。打开 Lasna 回执的回调记录，将其中的目标交易哈希与 Base 回执的交易哈希逐字核对。再看 Base 日志 0，事件内保存的源交易哈希及源日志序号 2 指向表中的 Ethereum Sepolia 报价。

## 给同一条告警一次查询机会

打开上方值班台并隐藏 **USDC/USD**，先用**零次查询**运行，再换成**一次查询**。Bitstamp 的归档收盘价补齐缺失项，模型建议观察。改为**隐藏两个美元价格**，在低于平价的报价下，规则会先查 USDC，留下 USDT 待核查。若要测试故障，隐藏 **USDT/USD** 并勾选**模拟数据源故障**。额度会耗尽，模型继续暂缓评分。

进入交接区，选择自己的行动并下载 JSON。对照所选来源、时间、模型结果和最终判断。下面两份记录来自脚本操作真实界面的演示。[值班员覆写模型建议](evidence/ai-review/one-lookup-override.json) · [故障后请求独立核查](evidence/ai-review/one-lookup-outage.json)

## 做出判断

测试报价比平价低 70 个基点。Bitstamp 的 USDC/USD 收盘价为 **0.999870 美元**，Coinbase 的 USDT/USD 为 **0.998720 美元**。两根分钟线均在签名前 12 秒收盘。币安此前 15 次有成交的收盘价中，**没有一次**同向跌破阈值。先作出选择，再展开理由。

<details><summary><strong>我会继续观察。</strong></summary>

这与冻结模型一致。独立行情未印证 70 个基点的下跌。Base 上的告警仍可查看，有新证据时复核人可继续升级。

</details>

<details><summary><strong>我会升级人工复核。</strong></summary>

如果财库无法承受漏报，这也有理由。模型在本例中建议观察。在历史对照中，模型对 3 次持续偏离建议观察，对另 1 次暂缓判断。人可以独立决定是否升级。

</details>

<details><summary><strong>我会先请求独立核查。</strong></summary>

切换到“签名时可用的证据”。当时缺少 USDC/USD、USDT/USD 及此前交易对的收盘记录。选择“请求独立核查”，就能把缺失项、价格时间范围、判断理由和三笔回执一起下载给接班人。切回历史行情时可以另作决定。

</details>

[查看 AI 复核记录和三份交接示例](evidence/ai-review/README.zh-CN.md)

[带时间戳的模型输入](evidence/market/public-context.json) · [运行输出](evidence/market/public-assessment.json) · [比较模型与两种简单策略](evidence/market/README.zh-CN.md)

## 自行复现

在 `track3/` 运行 `python3 scripts/market_evidence.py --live`。命令只读核验三链回执、获取行情并运行冻结模型。交互页默认展示经过匹配的回执快照，也可另行实时核验公网 RPC。首次进入交互页时，托管服务可能显示 **Open the page**，无需连接钱包。[安装与完整复现说明](README.md)
