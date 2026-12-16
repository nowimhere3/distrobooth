"""UI contract: run with Python Playwright and CHROMIUM or bundled Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import os
import sys
import threading
from playwright.sync_api import expect, sync_playwright
from smoke import Handler, root


def run(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 850}, has_touch=width < 600)
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: None if req.url.startswith(url) else errors.append(req.url))
    panel = page.get_by_role("region", name="Referral funnel health")

    def press(element):
        element.tap() if width < 600 else element.press("Enter")

    def act(key):
        press(page.locator(f'[data-do={key}]').first)

    def click(label):
        press(page.get_by_text(label, exact=True).first)

    def values(*numbers):
        expect(panel.locator("dl dd > strong")).to_have_text([str(v) for v in numbers])
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    def sign(alias):
        act("friend")
        page.locator("select[name=alias]").select_option(alias)
        click("Submit demo signup")

    def store():
        return page.evaluate('localStorage.getItem("marketplace.lab.v2")')

    try:
        page.goto(url)
        click("Seller lab")
        values(0, 0, 0, 0)
        expect(panel).to_contain_text("No referral links tested")
        expect(panel).to_contain_text("A visit-to-signup conversion rate isn’t available.")
        expect(panel.locator("#healthScope")).to_have_count(0)
        page.locator("#campaignSku").select_option("sprout")
        act("preview-viral")
        act("join")
        sign("Sam")
        act("verify")
        click("View referrer progress")
        sign("Sam")
        click("See campaign report")
        values(2, 1, 0, 1)
        expect(panel).to_contain_text("Duplicate signup · 1")
        page.locator("#referralMode").select_option("hybrid")
        act("preview-viral")
        act("join")
        act("friend")
        act("revisit")
        page.locator("select[name=alias]").select_option("Jo")
        click("Submit demo signup")
        click("See campaign report")
        values(4, 2, 1, 1)
        expect(panel).to_contain_text("1 of 2 accepted signups verified")
        expect(panel).to_contain_text("1 distinct identified demo visitor recorded")
        expect(panel).to_contain_text("1 blocked signup record")
        expect(panel).not_to_contain_text("Sam")  # no simulated identities in the dashboard
        expect(panel).not_to_contain_text("Preview buyer")
        if os.getenv("HEALTH_SCREENSHOTS"):
            expect(page.locator("#toast")).not_to_have_class("show", timeout=4000)
            panel.screenshot(path=f'/tmp/distrobooth-health-{width}.png')
        snapshot = store()
        scope = panel.locator("#healthScope")
        scope.select_option("2")
        expect(scope).to_be_focused()
        expect(scope).to_have_value("2")
        values(2, 1, 1, 0)
        expect(panel).to_contain_text("Lead records below still show all links")
        expect(panel.locator(".funnelBlocked")).to_have_count(0)
        expect(panel).to_contain_text("0 of 1 accepted signups verified")
        scope.select_option("1")
        expect(panel).to_contain_text("Duplicate signup · 1")
        values(2, 1, 0, 1)
        expect(panel).not_to_contain_text("identified demo visitor")
        toggle = page.get_by_role("button", name="Leads Blocked · 1")
        press(toggle)
        expect(toggle).to_have_attribute("aria-pressed", "true")
        assert store() == snapshot
        scope.select_option("2")
        press(panel.get_by_role("link", name="Review oldest pending signup"))
        expect(page.get_by_role("heading", name="Verification pending")).to_be_visible()
        act("verify")
        click("See campaign report")
        values(4, 2, 0, 2)
        expect(panel).to_contain_text("2 of 2 accepted signups verified")
        page.locator("#campaignSku").select_option("wave")
        values(0, 0, 0, 0)
        expect(panel).to_contain_text("Waveform")
        assert not errors, errors
        print("PASS", width, url)
    finally:
        page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root))) as httpd:
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        urls = [f"http://127.0.0.1:{httpd.server_port}/site/"]
        urls.extend(Path(arg).resolve().as_uri() for arg in sys.argv[1:])
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True)
            for url in urls:
                for width in (1280, 390, 320):
                    run(browser, url, width)
            browser.close()
        httpd.shutdown()
