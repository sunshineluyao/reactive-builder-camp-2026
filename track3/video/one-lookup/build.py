"""Capture real browser decisions, record narration and cut the public proof film.

Run python build.py --work /tmp/pegpulse-film. See README.md for dependencies.
"""
import argparse
import json
import os
import subprocess
import sys
import textwrap
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image, ImageDraw, ImageFont, ImageOps
from playwright.sync_api import sync_playwright
from reportlab.graphics.barcode.qrencoder import QRCode

HERE = Path(__file__).resolve().parent
TRACK = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
from render import soundtrack, stamp

INTRO = 64.75
TOTAL = 132
PROOF = 'https://github.com/sunshineluyao/reactive-builder-camp-2026/blob/main/track3/PROOF.md'
FIRST = HERE.parent / 'treasury-replay'
# Local seconds in the new segment. Each image comes from the controls in capture().
SCENES = [
    ('zero', 0, 10, 'No lookup available', 'Hide the USDC dollar price. With a budget of zero, the agent cannot check it. The missing price stays visible.', '隐藏 USDC 的美元价格。查询额度为零时，智能体无法补齐这项证据，界面会标出缺失的价格。'),
    ('one', 10, 22, 'One lookup resolves the missing price', 'Give the agent one lookup. It chooses Bitstamp and finds a USDC trade close twelve seconds before the signed alert.', '给予一次查询额度。智能体选择 Bitstamp，找到签名告警前 12 秒收盘的 USDC 成交分钟线。'),
    ('override', 22, 32, 'The volunteer makes the decision', 'The model recommends monitoring. I can still escalate and tell the next volunteer why.', '模型建议继续观察。我仍可以选择升级，并给接班志愿者留下理由。'),
    ('both', 32, 43, 'Two prices missing, one lookup available', 'Hide both dollar prices. For this below-parity quote, the agent checks USDC first. One lookup leaves the Tether price unresolved.', '隐藏两个美元价格。报价低于平价，智能体先查 USDC。额度用完，USDT 的美元价格仍待核查。'),
    ('outage', 43, 54, 'A failed request uses the slot', 'Now hide the Tether price and simulate a source outage. The Coinbase attempt uses the slot. The model withholds its score.', '再隐藏 USDT 价格并模拟数据源故障。Coinbase 查询占用唯一额度，模型继续暂缓评分。'),
    ('handoff', 54, 62, 'The next shift gets the record', 'I request independent verification. The downloaded handoff includes my reason, the attempted lookup and all three receipts.', '我选择请求独立核查。下载的交接记录包含理由、本次查询和三条交易回执。'),
    ('end', 62, 67.25, 'Would you wake the next shift?', 'Try the same alert and compare your decision.', '用同一条告警试一次，看看你会怎么决定。'),
]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(work):
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=TRACK)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('PEGPULSE_CHROMIUM') or None)
            page = browser.new_page(viewport={'width': 1120, 'height': 620}, device_scale_factor=1.5, accept_downloads=True)
            page.goto(f'http://127.0.0.1:{server.server_port}/review/index.html?lang=en&view=lookup#lookup')
            page.locator('#lookup-run:enabled').wait_for()
            def snap(name, selector):
                block = page.locator(selector)
                block.screenshot(path=work / (name+'.png'), animations='disabled')
            def run(expected):
                page.locator('#lookup-run').click()
                page.locator('#lookup-result').filter(has_text=expected).wait_for()
            def handoff(name, action, reason):
                page.locator('#lookup-handoff').click()
                page.locator(f'[data-answer="{action}"]').click()
                page.locator('#review-note').fill(reason)
                with page.expect_download() as job:
                    page.locator('#export-review').click()
                path = work / (name+'.json')
                job.value.save_as(path)
                record = json.loads(path.read_text())
                assert len(record['receipts']['legs']) == 3 and record['reviewer']['action'] == action
                snap(name, '.review-task')
            page.locator('#lookup-limit').select_option('0')
            run('Score withheld')
            snap('zero', '#lookup')
            page.locator('#lookup-limit').select_option('1')
            run('Continue observation')
            snap('one', '#lookup')
            handoff('override', 'escalate', 'I want a second reviewer to confirm the source before our next treasury transfer.')
            page.locator('#lookup-mask').select_option('both')
            run('Score withheld')
            page.locator('#lookup-missing').filter(has_text='USDT/USD').wait_for()
            snap('both', '#lookup')
            page.locator('#lookup-mask').select_option('USDT/USD')
            page.locator('#lookup-outage').check()
            run('Score withheld')
            snap('outage', '#lookup')
            handoff('handoff', 'verify', 'Check an independent USDT/USD trade after the source outage before alerting the next shift.')
            browser.close()
        server.shutdown()


def font(size, bold=False, cjk=False):
    path = ('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc' if cjk else
            '/usr/share/fonts/truetype/dejavu/DejaVuSans' + ('-Bold' if bold else '') + '.ttf')
    return ImageFont.truetype(path, size, index=2 if cjk else 0)


def qr_image(link):
    qr = QRCode(None, 1)
    qr.addData(link)
    qr.make()
    size = qr.getModuleCount()
    out = Image.new('RGB', (size+8, size+8), 'white')
    for row in range(size):
        for col in range(size):
            if qr.isDark(row, col):
                out.putpixel((col+4, row+4), (11,33,41))
    return out.resize((7*(size+8), 7*(size+8)), Image.Resampling.NEAREST)


def frames(work):
    for key, start, end, title, en, zh in SCENES:
        img = Image.new('RGB', (1600,900), '#0c2027')
        d = ImageDraw.Draw(img)
        d.text((62,26), 'REACTIVE PEGPULSE   /   TREASURY DESK', font=font(20, True), fill='#81dbc6')
        d.text((1540,27), 'SUNSHINE  ·  3S LAB', anchor='ra', font=font(19), fill='#b9d5cf')
        d.text((60,66), title, font=font(42, True), fill='#f8faf6')
        if key == 'end':
            d.text((98,244), 'Open the three receipts', font=font(53, True), fill='#f5f8ec')
            d.text((100,338), 'Ethereum Sepolia  →  Reactive Lasna  →  Base Sepolia', font=font(28), fill='#8cdfc8')
            d.text((100,425), 'Follow the source hash and log 2 into the Base alert.', font=font(26), fill='#c8d9d2')
            d.text((100,489), '打开三链回执，追溯同一条报价。', font=font(27,cjk=True), fill='#c8d9d2')
            qr = qr_image(PROOF)
            img.paste(qr, (1120, 182))
        else:
            shot = Image.open(work / (key+'.png')).convert('RGB')
            shot = ImageOps.contain(shot, (1472,582), Image.Resampling.LANCZOS)
            x, y = (1600-shot.width)//2, 132+(582-shot.height)//2
            d.rounded_rectangle((x-3,y-3,x+shot.width+2,y+shot.height+2),6,fill='#5d8c83')
            img.paste(shot,(x,y))
        d.rectangle((0,738,1600,900), fill='#122d34')
        eng = textwrap.wrap(en,width=89)
        d.multiline_text((800,752),'\n'.join(eng),anchor='ma',align='center',spacing=4,font=font(27),fill='white')
        d.text((800,840),zh,anchor='ma',font=font(25,cjk=True),fill='#a6edd8')
        img.save(work/(key+'-frame.png'))


def call(*args):
    subprocess.run([str(a) for a in args], check=True)


def assemble(work, voice):
    cues = [dict(t=s+.20,end=e-.15,en=en) for _,s,e,_,en,_ in SCENES]
    soundtrack(work,cues,TOTAL-INTRO,voice)
    for language, index in [('en',4),('zh',5)]:
        head = (FIRST/f'treasury-replay.{language}.srt').read_text().strip().split('\n\n')[:9]
        tail = [f'{i+10}\n{stamp(INTRO+scene[1]+.20)} --> {stamp(INTRO+scene[2]-.15)}\n{scene[index]}' for i,scene in enumerate(SCENES)]
        (HERE/f'one-lookup.{language}.srt').write_text('\n\n'.join(head+tail)+'\n')
    seq = work/'frames.ffconcat'
    seq.write_text('ffconcat version 1.0\n'+''.join(f"file '{k}-frame.png'\nduration {e-s}\n" for k,s,e,_,_,_ in SCENES)+f"file 'end-frame.png'\n")
    chapters = [(0, 24,'A volunteer sees a 70 bp quote'),(24,64.75,'Follow the three receipts'),(64.75,86.75,'Give the agent one lookup'),(86.75,107.75,'Override or withhold judgment'),(107.75,132,'Source outage and shift handoff')]
    meta = work/'chapters.txt'
    meta.write_text(';FFMETADATA1\n'+''.join(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(s*1000)}\nEND={round(e*1000)}\ntitle={t}\n' for s,e,t in chapters))
    ff = ['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y']
    call(*ff,'-i',FIRST/'PegPulse-Treasury-Replay.mp4','-f','concat','-safe','0','-i',seq,'-i',work/'voice.wav',
         '-i',HERE/'one-lookup.en.srt','-i',HERE/'one-lookup.zh.srt','-f','ffmetadata','-i',meta,
         '-filter_complex',f'[0:v]trim=duration={INTRO},setpts=PTS-STARTPTS,fps=24,setsar=1,format=yuv420p[v0];[1:v]fps=24,trim=duration={TOTAL-INTRO},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[v];[0:a]atrim=duration={INTRO},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo[a0];[2:a]aformat=sample_rates=48000:channel_layouts=stereo[a1];[a0][a1]concat=n=2:v=0:a=1[a]',
         '-map','[v]','-map','[a]','-map','3:0','-map','4:0','-map_metadata','-1','-map_chapters','5',
         '-metadata','title=Reactive PegPulse | One lookup','-metadata:s:s:0','language=eng','-metadata:s:s:1','language=zho',
         '-disposition:s:0','0','-disposition:s:1','0','-t',str(TOTAL),'-c:v','libx264','-threads','3','-preset','veryfast','-crf','23','-c:a','aac','-b:a','105k','-c:s','mov_text','-movflags','+faststart', HERE/'PegPulse-One-Lookup.mp4')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work',required=True,type=Path)
    parser.add_argument('--voice',type=Path,help='Piper ONNX voice with JSON sidecar. Omit for FFmpeg flite.')
    args = parser.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    capture(args.work)
    frames(args.work)
    assemble(args.work,args.voice)
