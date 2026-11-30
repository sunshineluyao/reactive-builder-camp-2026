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


if __name__ == "__main__":
    unittest.main(verbosity=2)
