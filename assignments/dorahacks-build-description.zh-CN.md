## 一条异常报价，值得叫醒财库同事吗？

社区财库值班员看到一笔测试报价，**1 USDC 只能换到 0.9930 USDT**。是其中一种稳定币偏离了美元锚定价，还是只有这一笔报价异常？Reactive PegPulse 让值班员先核查证据，再决定要不要通知接班人。

[观看 2 分 12 秒演示](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/video/one-lookup/PegPulse-One-Lookup.mp4) · [试用中文值班台](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/review/index.html?lang=zh&view=lookup#lookup) · [核对三笔回执](https://github.com/sunshineluyao/reactive-builder-camp-2026/blob/main/track3/PROOF.zh-CN.md)

### 一笔报价如何成为跨链告警

1. **Ethereum Sepolia 发布报价。** QuoteSource 在演示中扮演价格预言机，发布两笔模拟报价。对照价 **0.9990** 仍在 50 个基点的阈值内。[查看 0.9930 触发报价的源交易](https://sepolia.etherscan.io/tx/0xd97a9579a96a20c9868dd7f759079975e2ff1603eb903e42d3fd5ddfbbcc6604)
2. **Reactive Lasna 判断是否触发。** ReactiveAlert 订阅源链事件。**0.9930** 低于平价 70 个基点，因此合约请求回调。[查看 Reactive 交易](https://lasna.reactscan.net/tx/0x63639779506a135ff8cba06c4d8aff5230d029aed5dc781f8f902868f54e8d27)
3. **Base Sepolia 记录一条告警。** AlertSink 在 **Base 日志 0** 写入告警。该记录保留了原始 Sepolia 交易哈希及**源日志序号 2**，可据此确认是哪笔报价触发了告警。[查看回调回执](https://sepolia.basescan.org/tx/0x5e2a48caaf7ab64dd3f25c4f4b804cf30d09aabc6f885efb44033b91ce3ce602)

### 一次价格查询能改变什么？

签名时缺少独立美元参考价，模型暂缓评分。现在可以用事后找回的同期行情，在同一条告警上比较三种结果。

- **零次查询。** 隐藏 USDC/USD，模型继续暂缓评分。
- **一次查询。** 智能体选择 Bitstamp 并记录理由，找回告警前 12 秒的 USDC/USD 收盘价 **0.999870 美元**。结合已有的 USDT/USD 参考价和交易对历史行情，冻结神经网络建议**继续观察**。
- **仍有价格待核查。** 隐藏两种价格或模拟交易所故障，一次尝试就会用完额度。只要仍缺必要价格，模型就暂缓评分。

### 接班人能看到什么？

值班员可以**升级告警**、**继续观察**或**请求独立核查**。可下载的交接单保留判断、理由、查询记录和全部三笔回执。中英文值班台无需连接钱包，支持读取归档证据，也可直接查询交易所历史接口。

### 实现与验证

Solidity 实现链上合约，Foundry 测试合约行为，JavaScript 在浏览器中选择证据并运行神经网络，Python 核对回执并复原行情输入。测试覆盖查询成功、数据源故障和单次查询上限。**Sunshine** 签署了测试网交易。AI 工具协助编写代码、测试、文档和解说，影片中的值班判断为脚本化演示。
