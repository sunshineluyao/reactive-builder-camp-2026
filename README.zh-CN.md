# Reactive PegPulse

[English](README.md) · **简体中文**

**如果 1 USDC 只能换到 0.9930 USDT，财库值班员现在该通知同事吗？** PegPulse 让值班员沿三笔公开回执找到最初的报价，再核对当时的独立行情，决定升级、继续观察或请求补证。接班人可以看到理由、下次要查什么，以及同一条告警的来路。

**[观看财库值班录屏 · 2 分 12 秒](https://cdn.jsdelivr.net/gh/sunshineluyao/reactive-builder-camp-2026@c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/video/one-lookup/PegPulse-One-Lookup.mp4)** · [试用中文值班台](https://rawcdn.githack.com/sunshineluyao/reactive-builder-camp-2026/c5d0a4a6c3471abf8fd26e366e34f6e58fb20228/track3/review/index.html?lang=zh&view=lookup#lookup) · [逐笔核对公开回执](track3/PROOF.zh-CN.md)

**试试只给一次查询机会。** 隐藏 USDC/USD，先给智能体零次额度，再给一次。它会说明为什么选择 Bitstamp。告警前 12 秒的收盘价为 0.999870 美元，补齐后模型从暂缓评分转为建议观察。若查询失败，额度同样耗尽。最后由你给接班人留下判断。

Sunshine · Sunshine Swarm Superintelligence (3S) Lab · Reactive Builder Camp 2026 · Reactive Meets AI（赛道 3）

<picture>
  <source media="(max-width: 860px)" srcset="track3/visual/hero/mobile.zh-CN.svg">
  <img src="track3/visual/hero/desktop.zh-CN.svg" width="100%" alt="两笔 USDC/USDT 模拟报价中，0.9990 留在源链。0.9930 偏离平价 70 个基点，超过 50 个基点的阈值，Reactive Lasna 请求回调，Base Sepolia 写入一条告警。签名时暂缓评分。用同期真实行情回放后，模型建议继续观察。">
</picture>

在这次签名测试中，测试合约在 Ethereum Sepolia 模拟报价。Reactive Lasna 订阅报价事件并执行阈值规则，0.9990 留在源链，0.9930 触发 Base Sepolia 写入一条告警。预言机提供价格，Reactive 负责监听和触发回调。

[合约、部署与复现](track3/README.md) · [市场数据与对照结果](track3/evidence/market/README.zh-CN.md) · [MIT 项目许可](track3/LICENSE) · [DoraHacks 填写材料](assignments/hackathon-submission.txt)

[11 月 29 日营内 Demo Day · 展示与模拟问答（4 分 40 秒）](track3/demo-day/README.md) · [含双语备注的 PowerPoint](track3/demo-day/Reactive-PegPulse-Demo-Day.pptx) · [中文讲稿](track3/demo-day/script.md)

2026 年 11 月 27 日完成六次测试网签名。0.9990 的对照报价只产生源链记录。0.9930 的测试报价触发了 Lasna 的回调请求，Base Sepolia 记下一条预警。签名时没有行情，模型暂缓评分。事后用事件前已收盘的 Bitstamp、Coinbase 和币安行情重放，冻结模型建议**继续观察**。对 208 次后续记录完整的历史越界，模型升级了 200 次，其中 10 次随后仅短暂偏离。3 次持续偏离被分为观察，另 1 次暂缓判断。

价格缺失时，值班人可以请求独立核查，写下判断理由，并把行情时间和三笔回执一起交给接班人。三名 AI 复核者各自操作工作台，又回来复测了两轮。[查看五个历史案例与修复记录](track3/evidence/ai-review/README.zh-CN.md)

[从报价到人工复核的完整流程图](track3/README.md#从报价到人工复核) · [手机竖版封面](track3/visual/hero/mobile.zh-CN.svg)

<details>
<summary>查看本地三链演练动画（2 分 30 秒，中文字幕）</summary>

![本地回放中的阈值、三笔回执与复核决定](track3/video/demo.gif)

[本地演练音频、字幕和截图](track3/video/README.zh-CN.md) · [新增代码的 MIT 许可证](track3/LICENSE)

</details>

## 训练营作业

Reactive Builder Camp 2026 的个人学习笔记与作业。

- [学员实操手册](docs/handbook.md)
- [Day 0 作业 · 测试钱包、Foundry 与 lREACT](assignments/d0-environment-setup.md) · [可粘贴提交文本](assignments/d0-environment-setup-submission.txt)
- [Day 1 作业 · 稳定币价差的跨链预警](notes/d1-use-case.md)
- [Day 2 作业 · 读懂 Lasna 费用](assignments/d2-lasna-fees.md)
- [Day 3 作业 · 监控 Sepolia 代币转账](assignments/d3-sepolia-transfer-monitor.md) · [可粘贴提交文本](assignments/d3-sepolia-transfer-monitor-submission.txt) · [浏览器实操指南](experiments/sepolia-transfer-monitor/README.md)
- [Day 4 作业 · 跨链回调三步走](assignments/d4-cross-chain-callback.md) · [可粘贴提交文本](assignments/d4-cross-chain-callback-submission.txt) · [浏览器实操指南](experiments/cross-chain-callback/README.md)
- [Day 5 场景小实验 · 两次 Cron100 回调后停止](assignments/d5-cron100.md) · [可粘贴提交文本](assignments/d5-cron100-submission.txt) · [浏览器复现与资金流图](experiments/cron100/README.md)
- [Day 6 项目方向卡 · 稳定币跨链告警与证据核验](assignments/d6-project-direction.md)
- [给项目加保护 · 防误触发、防重复、设上限](track3/README.md#三条自动化保护) · [Foundry 测试截图](track3/evidence/forge-guards.png) · [出问题怎么办](track3/README.md#出问题怎么办) · [可粘贴提交文本](assignments/automation-guards-submission.txt)
