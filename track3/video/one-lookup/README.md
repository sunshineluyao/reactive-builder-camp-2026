# Reactive PegPulse · One lookup on the treasury desk

[Play the 2:12 film](PegPulse-One-Lookup.mp4) · [English captions](one-lookup.en.srt) · [中文字幕](one-lookup.zh.srt) · [Three public receipts](../../PROOF.md)

A volunteer has to decide whether a 0.9930 USDC/USDT quote warrants waking the treasury team. The opening follows a simulated quote through three public testnet transactions. Starting at 1:05, the film replays actual interactions with the review desk for the same signed event. English stock synthetic narration and visible English and Chinese captions accompany the film. It also includes both selectable subtitle tracks.

| Time | What to watch or try |
|---|---|
| 0:00 | Compare the 0.9990 control with the 0.9930 trigger on Ethereum Sepolia. |
| 0:24 | Follow Reactive Lasna’s callback to Base Sepolia. In Base log 0, find the source hash and source log index 2. |
| 1:05 | Hide USDC/USD. Run with zero lookups, then one. The archived Bitstamp close is $0.999870 at 13:38:00 UTC, 12 seconds before the signed quote. |
| 1:27 | The volunteer can escalate even after the model recommends observation. Then hide both prices and see which one lookup leaves unresolved. |
| 1:48 | Simulate a Coinbase outage. The model withholds its score. The volunteer requests an independent check and exports the receipts with that reason. |

The two JSON files are actual exports from the scripted browser session. The reviewer and rationale in each are demonstration examples. [Override](../../evidence/ai-review/one-lookup-override.json) · [Source outage](../../evidence/ai-review/one-lookup-outage.json)

## Production

[build.py](build.py) drives the published interface in Chromium using Python Playwright. It captures the rendered controls after each decision and saves the files the browser actually downloaded. Pillow places those captures on the 1600 × 900 canvas. ReportLab encodes the public proof page as a QR code. The first 64.75 seconds come from the [earlier receipt walkthrough](../treasury-replay/README.md). FFmpeg joins the segments at 24 frames per second, adds English audio, bilingual subtitle tracks and five chapters, and encodes H.264/AAC.

From this folder on Linux, install FFmpeg with flite, Python packages Pillow, reportlab and playwright, and the DejaVu Sans and Noto Sans CJK fonts. Run the commands below. Set PEGPULSE_CHROMIUM to use an existing Chromium binary. To use the stock voice from the published edition, install piper-tts and pass --voice with the path to en_US-lessac-medium.onnx and its adjacent JSON sidecar. [Voice files and model card](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium)

```sh
python3 -m pip install Pillow reportlab playwright
python3 -m playwright install chromium
python3 build.py --work /tmp/pegpulse-film
ffprobe -v error -show_entries format=duration -show_streams PegPulse-One-Lookup.mp4
```

## 中文

评委可以在 1 分 05 秒暂停，在中英文值班台重做同一判断。把 USDC/USD 隐藏后，先允许零次查询，再允许一次，比较两次评分。隐藏两种价格，或模拟数据源故障，再试一次。交接单会列出选了哪家交易所、理由、仍缺什么、值班员的决定，以及对应的三笔回执。录像中的值班员决定来自脚本化演示。

录制脚本通过 Playwright 实际操作浏览器，Pillow 排版操作画面，ReportLab 生成证据页二维码，Piper 合成英语旁白，FFmpeg 合成画面、音频和双语字幕。已签名的测试网交易可用区块浏览器独立核对。
