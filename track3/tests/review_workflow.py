"""Browser regressions for the treasury desk. Run with Playwright and a local Chromium.

python -m pip install playwright
python -m playwright install chromium
python tests/review_workflow.py
Set PEGPULSE_CHROMIUM to use an existing Chromium executable. All app traffic stays local.
"""

import json
import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

TRACK = Path(__file__).resolve().parents[1]
PACKET = json.loads((TRACK / "evidence/market/public-context.json").read_text())
RUN = json.loads((TRACK / "evidence/market/public-assessment.json").read_text())
PUBLIC_RUN = json.loads((TRACK / "evidence/public-run.json").read_text())
FILM = "../video/one-lookup/PegPulse-One-Lookup.mp4"


class QuietHTTP(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class ReviewWorkflow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(QuietHTTP, directory=TRACK)
        )
        cls.addClassCleanup(cls.server.server_close)
        Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.getenv("PEGPULSE_CHROMIUM") or None
        )
        cls.addClassCleanup(cls.browser.close)
        cls.origin = f"http://127.0.0.1:{cls.server.server_port}"

    def setUp(self):
        self.page = self.browser.new_page(accept_downloads=True)
        self.addCleanup(self.page.close)
        self.external = []

        def intercept(route):
            if route.request.url.startswith(self.origin + "/"):
                route.continue_()
            else:
                self.external.append(route.request.url)
                route.abort()

        self.page.route("https://**/*", intercept)

    def tearDown(self):
        self.assertEqual(self.external, [])

    def load(self, lang="en"):
        self.page.goto(self.origin + "/review/index.html?lang=" + lang)
        self.page.locator('[data-kind="market"][aria-pressed="true"]').wait_for()

    def switch(self, kind):
        self.page.locator(f'[data-kind="{kind}"]').click()

    def choose(self, action):
        self.page.locator(f'[data-answer="{action}"]').click()

    def download(self):
        with self.page.expect_download() as task:
            self.page.locator("#export-review").click()
        return json.loads(task.value.path().read_text())

    def import_packet(self, packet):
        self.page.locator("#context-input").set_input_files(
            {
                "name": "test-case.json",
                "mimeType": "application/json",
                "buffer": json.dumps(packet).encode(),
            }
        )
        self.page.locator("#source-kind").filter(has_text="Imported packet").wait_for()

    def test_context_specific_advice_and_checkpoint(self):
        self.load()
        self.switch("corroborated")
        self.choose("escalate")
        self.assertIn("agrees", self.page.locator("#task-feedback").inner_text())
        self.assertEqual(self.download()["evidence"]["provenance"], "synthetic")
        self.switch("absent")
        self.assertFalse(self.page.locator("#recorded-choice").is_visible())
        self.choose("observe")
        self.assertEqual(self.download()["reviewer"]["comparison"], "abstained")
        self.switch("corroborated")
        self.assertIn("Restored", self.page.locator("#task-feedback").inner_text())
        self.assertEqual(self.download()["reviewer"]["action"], "escalate")

    def test_original_verification_handoff_is_specific(self):
        self.load("zh")
        self.switch("absent")
        self.choose("verify")
        self.page.locator("#review-note").fill("补齐两个带有时间戳的美元参考价。")
        note = self.download()
        self.assertEqual(note["alert"]["evidenceId"], RUN["alert"]["evidenceId"])
        self.assertEqual(
            note["receipts"]["verificationAtExport"], "offline-public-snapshot"
        )
        self.assertEqual(
            {k: v["logIndex"] for k, v in note["receipts"]["legs"].items()},
            {"origin": 2, "reactive": 2, "destination": 0},
        )
        self.assertEqual(note["model"]["reasonCode"], "no_reference_packet")
        self.assertEqual(
            note["model"]["runtimeReasonCode"], RUN["originalDecision"]["code"]
        )
        self.assertFalse(note["model"]["inferenceRan"])
        self.assertIsNone(note["model"]["priorityScore"])
        self.assertEqual(
            [v["status"] for v in note["evidence"]["references"]],
            ["missing", "missing"],
        )
        self.assertIn("USDC/USD + USDT/USD", note["reviewer"]["nextCheck"])
        self.assertIn("15 分钟", note["reviewer"]["nextCheck"])
        self.assertEqual(
            note["reviewer"]["rationale"], "补齐两个带有时间戳的美元参考价。"
        )

    def test_market_override_survives_only_its_own_case_and_action(self):
        self.load()
        self.choose("escalate")
        self.page.locator("#review-note").fill("Desk wants an independent venue check.")
        first = self.download()
        self.switch("missing")
        self.choose("verify")
        partial = self.download()
        self.assertEqual(
            [q["status"] for q in partial["evidence"]["references"]],
            ["available", "missing"],
        )
        self.assertEqual(partial["model"]["reasonCode"], "missing_reference")
        self.assertIsNone(partial["reviewer"]["rationale"])
        self.switch("market")
        note = self.download()
        self.assertEqual(note["reviewer"], first["reviewer"])
        self.assertEqual(note["reviewer"]["comparison"], "overrides")
        self.assertEqual(
            [q["ageSeconds"] for q in note["evidence"]["references"]], [12, 12]
        )
        self.assertEqual(note["evidence"]["pairHistory"]["latestAgeSeconds"], 12)
        self.choose("observe")
        self.assertIsNone(self.download()["reviewer"]["rationale"])

    def test_imported_packet_replacement_and_utc_direction(self):
        self.load()
        self.import_packet(PACKET)
        self.choose("verify")
        self.page.locator("#review-note").fill("Old import.")
        wrong = dict(PACKET, alertId="another-event")
        self.import_packet(wrong)
        self.page.locator("#decision-label").filter(has_text="Insufficient").wait_for()
        self.assertFalse(self.page.locator("#export-review").is_visible())
        self.choose("verify")
        note = self.download()
        self.assertEqual(note["evidence"]["packetStatus"], "context-mismatch")
        self.assertIsNone(note["reviewer"]["rationale"])
        self.assertTrue(
            all(q["status"] == "missing" for q in note["evidence"]["references"])
        )
        late = json.loads(json.dumps(PACKET))
        late["references"]["USDC/USD"]["observedAt"] = RUN["alert"]["observedAt"] + 3
        self.load("zh")
        self.page.locator("#context-input").set_input_files(
            {
                "name": "future.json",
                "mimeType": "application/json",
                "buffer": json.dumps(late).encode(),
            }
        )
        self.page.locator("#review-evidence").filter(
            has_text="晚于告警 3 秒"
        ).wait_for()
        self.choose("verify")
        note = self.download()
        self.assertEqual(note["evidence"]["references"][0]["status"], "future")
        self.assertIsNone(note["model"]["priorityScore"])
        self.assertIn(
            "告警前 12 秒", self.page.locator("#review-evidence").inner_text()
        )

    def test_late_import_cannot_replace_newer_desk_decision(self):
        self.load()
        self.page.evaluate("""() => {const read = File.prototype.text; File.prototype.text = async function() {
            if (this.name === 'slow.json') await new Promise(resolve=>{window.releaseRead=resolve});
            return read.call(this); };}""")
        self.page.locator("#context-input").set_input_files(
            {
                "name": "slow.json",
                "mimeType": "application/json",
                "buffer": json.dumps(PACKET).encode(),
            }
        )
        self.switch("missing")
        self.choose("verify")
        self.page.evaluate("window.releaseRead()")
        self.page.evaluate("new Promise(r=>setTimeout(r,75))")
        note = self.download()
        self.assertEqual(
            (note["evidence"]["kind"], note["reviewer"]["action"]),
            ("missing", "verify"),
        )

    def test_mobile_and_multiline_print_in_both_languages(self):
        self.page.set_viewport_size({"width": 320, "height": 800})
        for lang, rationale in [
            (
                "en",
                "First line\nSecond line\nThird line\nFourth line\nFifth line\nFinal line",
            ),
            ("zh", "第一行\n第二行\n第三行\n第四行\n第五行\n第六行"),
        ]:
            with self.subTest(lang=lang):
                self.page.emulate_media(media="screen")
                self.load(lang)
                heading = self.page.get_by_role("heading", level=1)
                self.assertEqual(heading.inner_text(), "Would you wake the treasury team?"
                                 if lang == "en" else "要不要叫醒财库同事？")
                prompt = self.page.locator("#desk-quote")
                self.assertIn("0.9930 USDT", prompt.inner_text())
                self.assertIn("test quote" if lang == "en" else "测试报价", prompt.inner_text())
                self.assertIn("next shift" if lang == "en" else "下一班", prompt.inner_text())
                self.assertTrue(prompt.evaluate("e => e.getBoundingClientRect().bottom < innerHeight"))
                film = self.page.locator("#film-link")
                self.assertEqual(film.get_attribute("href"), FILM)
                self.assertIn("2:12" if lang == "en" else "2 分 12 秒", film.inner_text())
                self.assertTrue(
                    self.page.evaluate(
                        "document.documentElement.scrollWidth <= innerWidth"
                    )
                )
                self.choose("escalate")
                self.page.locator("#review-note").fill(rationale)
                self.page.emulate_media(media="print")
                self.assertTrue(self.page.locator("#print-note").is_visible())
                self.assertEqual(
                    self.page.locator("#print-note").inner_text(), rationale
                )
                self.assertFalse(self.page.locator("#review-note").is_visible())

    def test_one_lookup_success_override_and_export(self):
        reads = []
        self.page.on("request",lambda req: reads.append(req.url) if "/lookup/" in req.url else None)
        self.page.goto(self.origin + "/review/index.html?lang=en&view=lookup#lookup")
        self.page.locator('[data-kind="lookup"][aria-pressed="true"]').wait_for()
        self.assertIn("Score withheld",self.page.locator("#lookup-result").inner_text())
        self.page.locator("#lookup-run").click()
        self.page.locator("#lookup-result").filter(has_text="Continue observation").wait_for()
        self.assertTrue(self.page.locator("#lookup-run").is_disabled())
        self.assertEqual([r.rsplit("/",1)[1] for r in reads],["index.json","bitstamp-usdc-usd.json"])
        self.page.locator("#lookup-handoff").click()
        self.choose("escalate")
        self.page.locator("#review-note").fill("Our second volunteer should review this event.")
        result=self.download()
        audit=result["evidence"]["lookup"]
        self.assertEqual(audit["request"]["observation"]["usdMicros"],999870)
        self.assertEqual(audit["after"]["decision"],"observe")
        self.assertEqual(result["reviewer"]["comparison"],"overrides")
        self.assertEqual(len(result["receipts"]["legs"]),3)
        self.switch("market")
        self.assertFalse(self.page.locator("#recorded-choice").is_visible())
        self.switch("lookup")
        self.assertIn("second volunteer",self.page.locator("#review-note").input_value())

    def test_one_lookup_zero_budget_failure_and_two_missing_in_chinese(self):
        self.page.set_viewport_size({"width":320,"height":820})
        self.load("zh")
        self.page.locator("#lookup-run").wait_for()
        self.page.locator("#lookup-mask").select_option("both")
        self.page.locator("#lookup-limit").select_option("0")
        self.page.locator("#lookup-run").click()
        self.assertIn("未获查询额度",self.page.locator("#lookup-observation").inner_text())
        self.page.locator("#lookup-limit").select_option("1")
        self.page.locator("#lookup-run").click()
        self.page.locator("#lookup-missing").filter(has_text="仍需核查：USDT/USD").wait_for()
        self.assertIn("先核查 USDC",self.page.locator("#lookup-why").inner_text())
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        self.page.locator("#lookup-mask").select_option("USDT/USD")
        self.page.locator("#lookup-outage").check()
        self.page.locator("#lookup-run").click()
        self.assertIn("模拟数据源故障",self.page.locator("#lookup-observation").inner_text())
        self.choose("verify")
        out=self.download()
        self.assertEqual(out["evidence"]["lookup"]["used"],1)
        self.assertEqual(out["evidence"]["lookup"]["request"]["venue"],"Coinbase")
        self.assertIsNone(out["model"]["priorityScore"])
        self.assertIn("USDT/USD",out["reviewer"]["nextCheck"])

    def test_direct_source_failure_does_not_fall_back_to_an_extra_read(self):
        self.load()
        self.page.locator("#lookup-run").wait_for()
        requests=[]
        def reject(route):
            requests.append(route.request.url)
            route.fulfill(status=503, content_type="application/json", body="{}",
                          headers={"Access-Control-Allow-Origin":"*"})
        self.page.route("https://www.bitstamp.net/api/v2/ohlc/**",reject)
        self.page.locator("#lookup-channel").select_option("exchange")
        self.page.locator("#lookup-run").click()
        self.page.locator("#lookup-observation").filter(has_text="could not be reached").wait_for()
        self.assertEqual(requests,[PACKET["references"]["USDC/USD"]["source"]])
        self.choose("verify")
        out=self.download()["evidence"]["lookup"]
        self.assertEqual((out["sourceMode"],out["used"]),("historical-exchange-api",1))
        self.assertIsNone(out["request"]["observation"])

    def test_new_trial_ignores_an_older_response(self):
        self.load()
        self.page.locator("#lookup-run").wait_for()
        self.page.evaluate("""() => {const original=window.fetch; window.fetch=async (...args)=>{
            const response=await original(...args);
            if (String(args[0]).endsWith("bitstamp-usdc-usd.json")) {
                await new Promise(resolve=>{window.finishFirst=resolve;});
            }
            return response;
        };}""")
        self.page.locator("#lookup-run").click()
        self.page.wait_for_function("typeof window.finishFirst === 'function'")
        self.page.locator("#lookup-mask").select_option("USDT/USD")
        self.page.locator("#lookup-run").click()
        self.page.locator("#lookup-result").filter(has_text="Continue observation").wait_for()
        self.page.evaluate("window.finishFirst()")
        self.choose("observe")
        out=self.download()["evidence"]["lookup"]
        self.assertEqual(out["request"]["pair"],"USDT/USD")
        self.assertEqual(out["request"]["observation"]["usdMicros"],998720)

    def test_live_recheck_retries_only_unavailable_providers(self):
        for fault, success in [("null receipt", True), ("null block", True),
                               ("HTTP 503", True), ("wrong chain", False),
                               ("wrong block hash", False)]:
            with self.subTest(fault=fault):
                self.load()
                networks = self.page.evaluate("ReceiptProof.networks")
                providers = {network[key].rstrip("/"): role
                             for role, network in networks.items()
                             for key in ("rpc", "fallbackRpc") if key in network}
                primary = networks["origin"]["rpc"].rstrip("/")
                backup = networks["origin"]["fallbackRpc"].rstrip("/")
                backup_calls = []

                def respond(route):
                    endpoint = route.request.url.rstrip("/")
                    role = providers[endpoint]
                    request = route.request.post_data_json
                    method = request["method"]
                    if endpoint == backup:
                        backup_calls.append(method)
                    receipt = PUBLIC_RUN["receipts"][role]
                    if method == "eth_chainId":
                        value = hex(PUBLIC_RUN[role]["chainId"])
                        if endpoint == primary and fault == "wrong chain":
                            value = "0x1"
                    elif method == "eth_getTransactionReceipt":
                        value = receipt
                        if endpoint == primary and fault == "null receipt":
                            value = None
                        if endpoint == primary and fault == "HTTP 503":
                            route.fulfill(status=503)
                            return
                    else:
                        self.assertEqual(method, "eth_getBlockByNumber")
                        index = int(receipt["transactionIndex"], 16)
                        other_hash = "0x" + "ab" * 32
                        value = {"hash": receipt["blockHash"], "number": receipt["blockNumber"],
                                 "timestamp": receipt["logs"][0]["blockTimestamp"],
                                 "transactions": [other_hash] * index + [receipt["transactionHash"]]}
                        if endpoint == primary and fault == "null block":
                            value = None
                        if endpoint == primary and fault == "wrong block hash":
                            value["hash"] = other_hash
                    route.fulfill(json={"jsonrpc": "2.0", "id": request["id"], "result": value})

                self.page.route("https://**/*", respond)
                try:
                    self.page.locator("#live-check").click()
                    if success:
                        self.page.locator("#mode").filter(has_text="RPC verified").wait_for()
                        self.assertEqual(backup_calls, ["eth_chainId", "eth_getTransactionReceipt",
                                                        "eth_getBlockByNumber"])
                    else:
                        reason = "another network" if fault == "wrong chain" else "no longer canonical"
                        self.page.locator("#live-progress").filter(has_text=reason).wait_for()
                        self.assertIn("Offline", self.page.locator("#mode").inner_text())
                        self.assertEqual(backup_calls, [])
                finally:
                    self.page.unroute("https://**/*", respond)


if __name__ == "__main__":
    unittest.main(verbosity=2)
