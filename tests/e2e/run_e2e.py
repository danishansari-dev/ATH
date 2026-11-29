"""
Real Chromium Manifest V3 end-to-end verification suite for the ATH Chrome Extension.
Serves all fixtures over local HTTP, loads the built unpacked extension from dist/,
and validates CSS Custom Highlights, zero DOM mutation, dark/light theme routing,
infinite scroll incremental updates, SPA pushState navigation, popup/options UI,
exclusion persistence, and long-article performance metrics.
"""

from __future__ import annotations

import functools
import http.server
import os
import shutil
import socketserver
import tempfile
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
FIXTURES_DIR = ROOT / "tests" / "fixtures"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Serves fixture HTML files without cluttering stdout with HTTP access logs."""

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        return


def generate_long_stress_html(paragraphs_count: int = 200) -> str:
    """Generates a 200-paragraph multi-topic long article HTML page for live browser benchmarking."""
    templates = [
        lambda i: f"<p>Electrical substations require thermal monitoring across urban zones. Solid-state relays cut fault isolation time by {22 + (i % 19)}% while lowering annual maintenance by ${45 + (i % 20)},000 per district. Routine safety audits occur every spring.</p>",
        lambda i: f"<p>Metropolitan fiber backbones experience heavy evening congestion during peaks. Coherent optical transceivers doubled capacity (2.4x throughput) at {11 + (i % 8)}ms lower round-trip latency across peering hubs. Copper conduits remain archived.</p>",
        lambda i: f"<p>Coastal desalination plants balance membrane pressure against intake salinity. Energy recovery turbines reduced pump electricity demand by {18 + (i % 15)}% across 140 million liters daily, though crews must flush cartridges every {21 + (i % 9)} days.</p>",
        lambda i: f"<p>Automated commuter rail signaling coordinates train headways during rush hours. Moving-block telemetry raised corridor throughput by {31 + (i % 14)}% without new track mileage, saving $1.8 million per mile in capital expenditure.</p>",
        lambda i: f"<p>Deep geothermal district heating loops supply steady winter thermal loads. Closed-loop titanium exchangers delivered 94.{i % 9}% seasonal uptime with zero combustion emissions across 64 civic buildings.</p>",
        lambda i: f"<p>Offshore wind arrays connect via subsea HVDC transmission links. Proactive gearbox vibration analytics prevented 88% of unscheduled vessel dispatches and extended bearing life by {4 + (i % 5)} years.</p>",
        lambda i: f"<p>Hospital microgrids isolate surgical suites instantaneously during disturbances. Battery banks sustained full operating-room backup loads for {14 + (i % 10)} hours at &lt;8ms transfer delay. Warning: Never bypass transfer interlocks.</p>",
        lambda i: f"<p>Container port electrification replaces diesel tractors with shore berths. Shore-power hookups eliminated {65 + (i % 15)}% of berth-side particulate emissions and saved $310,000 annually in fuel per crane aisle.</p>",
        lambda i: f"<p>Highway mountain tunnels rely on redundant jet fans and carbon monoxide sensors. Variable-frequency drive ventilation cut fan power draw by {27 + (i % 12)}% while keeping exhaust levels below 25 ppm thresholds.</p>",
        lambda i: f"<p>Regional cold-storage warehouses preserve harvests through summer heatwaves. Two-stage ammonia chillers held humidity at 91% while cutting compressor kilowatt demand by {19 + (i % 11)}%.</p>",
    ]
    parts = [templates[i % len(templates)](i) for i in range(paragraphs_count)]
    body = "\n".join(parts)
    return (
        "<!doctype html><html lang='en'><head><meta charset='UTF-8'>"
        "<title>Metropolitan Grid Modernization Stress Report</title></head>"
        f"<body><main><article><h1>Metropolitan Grid Modernization Stress Report</h1>{body}"
        "</article></main></body></html>"
    )


def start_fixture_server() -> tuple[socketserver.TCPServer, int, Path]:
    """Starts a local HTTP server hosting fixtures plus a generated 200-paragraph article."""
    stress_file = FIXTURES_DIR / "_long_stress_generated.html"
    stress_file.write_text(generate_long_stress_html(200), encoding="utf-8")

    handler = functools.partial(QuietHandler, directory=str(FIXTURES_DIR))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port, stress_file


def read_css_highlights(page) -> dict[str, list[str]]:
    """Extracts currently registered CSS.highlights bucket names and highlighted range texts."""
    return page.evaluate(
        """() => {
          const out = {};
          if (!window.CSS || !CSS.highlights) return out;
          for (const [name, hl] of CSS.highlights.entries()) {
            const texts = [];
            for (const r of hl.values()) {
              texts.push(r.toString().replace(/\\s+/g, ' ').trim());
            }
            out[name] = texts;
          }
          return out;
        }"""
    )


def wait_for_highlights(page, timeout_s: float = 6.0) -> dict[str, list[str]]:
    """Polls CSS.highlights until at least one range is painted or timeout elapses."""
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        hl = read_css_highlights(page)
        total = sum(len(v) for v in hl.values())
        if total > 0:
            return hl
        page.wait_for_timeout(120)
    return read_css_highlights(page)


def main() -> None:
    assert DIST_DIR.exists(), f"Missing dist/ directory at {DIST_DIR}"
    httpd, port, stress_file = start_fixture_server()
    user_data_dir = tempfile.mkdtemp(prefix="ath-e2e-profile-")
    base_url = f"http://127.0.0.1:{port}"
    try:
        with sync_playwright() as p:
            context = p.chromium.launch_persistent_context(
                user_data_dir=user_data_dir,
                channel="chromium",
                headless=True,
                args=[
                    f"--disable-extensions-except={DIST_DIR}",
                    f"--load-extension={DIST_DIR}",
                    "--no-first-run",
                    "--no-default-browser-check",
                ],
            )
            try:
                # Open a fixture page first so MV3 service worker wakes reliably even on cold launch.
                page = context.new_page()
                console_errors: list[str] = []
                page.on("pageerror", lambda err: console_errors.append(str(err)))
                page.goto(f"{base_url}/news.html", wait_until="domcontentloaded")

                sw = (
                    context.service_workers[0]
                    if context.service_workers
                    else context.wait_for_event("serviceworker", timeout=15000)
                )
                ext_id = sw.url.split("/")[2]
                print(f"[E2E] Loaded unpacked ATH extension id={ext_id}")

                # 1. Verify News, E-Commerce, Docs, Wikipedia, Jobs, Research fixtures + zero DOM mutation.
                checks = [
                    ("news.html", ["62%", "18% reserve capacity"]),
                    ("ecommerce.html", ["$219.00", "46 hours"]),
                    ("docs.html", ["SDK v5.1", "Never expose signing secrets"]),
                    ("wikipedia.html", ["Photosynthesis is defined as"]),
                    ("jobs.html", ["$210,000"]),
                    ("research.html", ["54%"]),
                ]
                for filename, expected_snippets in checks:
                    page.goto(f"{base_url}/{filename}", wait_until="domcontentloaded")
                    hl = wait_for_highlights(page)
                    all_texts = " || ".join(t for items in hl.values() for t in items)
                    mark_count = page.locator("mark.ath-highlight-mark").count()
                    assert mark_count == 0, f"{filename}: expected zero DOM <mark> mutations under CSS.highlights, found {mark_count}"
                    for snippet in expected_snippets:
                        assert snippet in all_texts, f"{filename}: missing expected highlight '{snippet}' in {all_texts}"
                    print(f"[E2E] {filename}: OK ({sum(len(v) for v in hl.values())} CSS ranges, 0 DOM mutations)")

                # 2. Verify SPA, Dark-Surface Luminance Routing, Infinite Scroll, and pushState Navigation.
                page.goto(f"{base_url}/spa-infinite.html", wait_until="domcontentloaded")
                spa_hl = wait_for_highlights(page)
                dark_texts = " || ".join(
                    spa_hl.get("ath-primary-dark", []) + spa_hl.get("ath-supporting-dark", [])
                )
                assert "HMAC-SHA256" in dark_texts or "December 15, 2026" in dark_texts, (
                    f"Expected dark-surface highlight routing on .dark-card, got: {spa_hl}"
                )
                initial_count = sum(len(v) for v in spa_hl.values())
                print(f"[E2E] spa-infinite.html initial: OK ({initial_count} ranges, dark-card bucket verified)")

                # Infinite scroll batch click
                page.click("#btn-load-more")
                page.wait_for_timeout(850)
                after_scroll = read_css_highlights(page)
                after_scroll_texts = " || ".join(t for items in after_scroll.values() for t in items)
                assert "zero-copy buffers" in after_scroll_texts, (
                    f"Expected incremental MutationObserver highlight on infinite batch, got: {after_scroll}"
                )
                after_scroll_count = sum(len(v) for v in after_scroll.values())
                assert after_scroll_count > initial_count, "Infinite batch should append highlights without dropping prior ones"
                print(f"[E2E] spa-infinite.html infinite scroll: OK ({initial_count} -> {after_scroll_count} ranges)")

                # SPA pushState navigation
                page.click("#nav-pricing")
                page.wait_for_timeout(900)
                pricing_hl = read_css_highlights(page)
                pricing_texts = " || ".join(t for items in pricing_hl.values() for t in items)
                assert "$49/month" in pricing_texts or "Overage traffic" in pricing_texts, (
                    f"Expected fresh highlights after SPA pushState navigation, got: {pricing_hl}"
                )
                assert "zero-copy buffers" not in pricing_texts, "Stale previous-route highlights must be cleared on SPA navigation"
                print(f"[E2E] spa-infinite.html SPA pushState navigation: OK ({sum(len(v) for v in pricing_hl.values())} ranges)")

                # 3. Real Browser Stress Test (200-paragraph long article).
                t0 = time.perf_counter()
                page.goto(f"{base_url}/_long_stress_generated.html", wait_until="domcontentloaded")
                long_hl = wait_for_highlights(page)
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                heap_info = page.evaluate(
                    "() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1024) : null"
                )
                long_count = sum(len(v) for v in long_hl.values())
                assert 5 <= long_count <= 34, f"Expected balanced cap on 200-paragraph page, got {long_count}"
                print(f"[E2E] 200-para stress page: {long_count} highlights in {elapsed_ms:.1f}ms wall time, heap={heap_info}KB")

                # 4. Verify live extension-to-content-script messaging (status, mode scaling, clear, reanalyze).
                page.goto(f"{base_url}/research.html", wait_until="domcontentloaded")
                wait_for_highlights(page)

                opt_page = context.new_page()
                opt_page.on("pageerror", lambda err: console_errors.append(str(err)))
                opt_page.goto(f"chrome-extension://{ext_id}/options/options.html", wait_until="domcontentloaded")

                status_res = opt_page.evaluate(
                    """async (targetUrl) => {
                      const tabs = await chrome.tabs.query({ url: targetUrl });
                      const tabId = tabs[0].id;
                      const initial = await chrome.tabs.sendMessage(tabId, { type: 'ATH_GET_STATUS' });
                      const cleared = await chrome.tabs.sendMessage(tabId, { type: 'ATH_CLEAR_HIGHLIGHTS' });
                      const reanalyzed = await chrome.tabs.sendMessage(tabId, { type: 'ATH_REANALYZE' });
                      return { initial, cleared, reanalyzed };
                    }""",
                    f"{base_url}/research.html",
                )
                assert status_res["initial"]["categoryResult"]["primary"] == "research"
                assert status_res["initial"]["highlightCount"] >= 2
                assert status_res["cleared"]["highlightCount"] == 0
                assert status_res["reanalyzed"]["highlightCount"] >= 2
                print("[E2E] Live tab messaging (GET_STATUS, CLEAR, REANALYZE): OK")

                # 5. Verify Options UI exclusion persistence enforces 0 highlights on excluded URL.
                opt_page.fill("#exclude-input", f"{base_url}/news.html")
                opt_page.click("#exclude-form button[type='submit']")
                opt_page.wait_for_timeout(250)
                opt_page.reload(wait_until="domcontentloaded")
                excluded_text = opt_page.locator("#excluded-list").inner_text()
                assert f"{base_url}/news.html" in excluded_text, f"Exclusion should persist across reloads, got: {excluded_text}"

                page.goto(f"{base_url}/news.html", wait_until="domcontentloaded")
                page.wait_for_timeout(600)
                excluded_hl = read_css_highlights(page)
                assert sum(len(v) for v in excluded_hl.values()) == 0, f"Excluded URL must have 0 highlights, got {excluded_hl}"
                print("[E2E] Global exclusion list live enforcement: OK")

                # Verify Popup UI renders cleanly without errors.
                pop_page = context.new_page()
                pop_page.on("pageerror", lambda err: console_errors.append(str(err)))
                pop_page.goto(f"chrome-extension://{ext_id}/popup/popup.html", wait_until="domcontentloaded")
                assert pop_page.locator("#mode-selector .seg-btn").count() == 3
                assert pop_page.locator("#color-selector .swatch").count() == 5

                # Reset via options and verify exclusion cleared and news.html highlights again.
                opt_page.click("#btn-reset-all")
                opt_page.wait_for_timeout(250)
                assert "No excluded websites added." in opt_page.locator("#excluded-list").inner_text()

                page.goto(f"{base_url}/news.html", wait_until="domcontentloaded")
                restored_hl = wait_for_highlights(page)
                assert sum(len(v) for v in restored_hl.values()) >= 1, "Highlights should resume after reset"

                assert len(console_errors) == 0, f"Unexpected page errors: {console_errors}"
                print("[E2E] Popup UI, Options UI, exclusion persistence, and reset: OK")
            finally:
                context.close()
    finally:
        httpd.shutdown()
        httpd.server_close()
        if stress_file.exists():
            stress_file.unlink()
        shutil.rmtree(user_data_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
