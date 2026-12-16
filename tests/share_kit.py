"""Local-only invite flow. Stub clipboard writes so tests never replace a user's clipboard.

Run: python3 tests/share_kit.py [optional-path-to-bundled-preview.html]
"""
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
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value: {
      async writeText(t){if(window.denyCopy) throw Error('denied'); window.lastCopy=t;}
    }});""")
    def act(key):
        button = page.locator('[data-do="'+key+'"]').first
        button.tap() if width < 600 else button.press("Enter")

    def store():
        return page.evaluate('localStorage.getItem("marketplace.lab.v2")')

    def try_kit(hybrid):
        act("join")
        expect(page.locator("#shareTitle")).to_be_focused()
        link = page.get_by_label("Your referral link").input_value()
        assert link.startswith(("" if url.startswith("file:") else url)+"#/p/sprout?via=")
        before = store()
        drafts = set()
        for style in ("friend", "group", "email"):
            button = page.locator(f'[data-do=share-style][data-value={style}]')
            button.tap() if width < 600 else button.press("Space")
            expect(button).to_have_attribute("aria-pressed", "true")
            assert page.locator('.shareStyles [aria-pressed=true]').count() == 1
            draft = page.locator("#shareDraft").text_content()
            assert ("Eligible demo visits" in draft) == hybrid
            assert ("Subject:" in draft) == (style == "email")
            assert "Sprout" in draft and "help me earn" in draft and "No purchase needed" in draft
            assert draft.endswith(link) and draft.count(link) == 1 and "file:" not in draft
            drafts.add(draft)
            act("copy-invite")
            expect(page.locator("#shareStatus")).to_contain_text("Invite copied")
            assert page.evaluate("window.lastCopy") == draft
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert len(drafts) == 3
        page.evaluate('window.denyCopy=true')
        act("copy-invite")
        expect(page.locator("#shareStatus")).to_contain_text("Clipboard unavailable")
        assert page.evaluate("getSelection().toString()") == draft
        assert before == store(), "Changing style or copying altered the ledger"
        page.evaluate('window.denyCopy=false')
        return link

    try:
        page.goto(url)
        act("preview-viral")
        link = try_kit(False)
        page.goto(link if link.startswith("http") else url+link)
        page.locator("select[name=alias]").select_option("Sam")
        page.get_by_text("Submit demo signup", exact=True).click()
        act("verify")
        page.get_by_text("View referrer progress", exact=True).click()
        expect(page.locator(".milestones")).to_contain_text("1 verified email signup")
        assert link == page.get_by_label("Your referral link").input_value()
        page.get_by_text("Seller lab", exact=True).click()
        page.locator("#campaignSku").select_option("sprout")
        page.locator("#referralMode").select_option("hybrid")
        act("preview-viral")
        assert try_kit(True) != link
        act("milestone")
        act("milestone")
        expect(page.locator(".shareKit")).to_have_count(0)
        expect(page.locator("[data-do=upgrade]")).to_contain_text("Claim free upgrade")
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
