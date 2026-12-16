"""Keyboard and reflow checks for the marketplace. Optionally pass the offline bundle."""
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright, expect


def check(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(3000)
    try:
        page.goto(url)
        assert page.locator("h1").count() == 1
        assert page.locator(".viralDiagram b").all_inner_texts() == [
            "Dream it.", "Build it.", "Sell it.", "Scale it."
        ]
        intro = page.locator(".viralIntro")
        expect(intro).to_contain_text("You choose the reward and how many verified signups unlock it.")
        assert not any(x in intro.inner_text() for x in ("50%", "5 verified", "10 verified", "Five verified", "Ten make"))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for action, destination in [
            ("preview-viral", "Earn your campaign pack"),
            ("report-for", "Sprout · Campaign report"),
        ]:
            cta = page.locator(f'.viralIntro [data-do="{action}"]')
            for _ in range(16):
                page.keyboard.press("Tab")
                if cta.evaluate('el => el.matches(":focus-visible")'):
                    break
            expect(cta).to_be_focused()
            assert cta.evaluate("""el => {
                const css = getComputedStyle(el);
                return css.outlineStyle !== 'none' && css.transitionDuration === '0s';
            }""")
            page.keyboard.press("Enter")
            expect(page.locator("main")).to_contain_text(destination, timeout=3000)
            page.goto(url.split('#')[0] + '#/market')
            expect(page.locator(".viralHero")).to_be_visible()
        assert not errors, errors
        print("PASS landing:", width, url)
    finally:
        page.close()


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "site/index.html"
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True)
        for width in (320, 390, 781, 1280):
            check(browser, target.resolve().as_uri(), width)
        browser.close()
