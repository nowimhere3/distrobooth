"""Check the build path from the user's demo entry. Requires Playwright and Chromium."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 900})
    issues = []
    origin = url.split("/site/", 1)[0] + "/"
    page.on("pageerror", lambda error: issues.append(str(error)))
    page.on("request", lambda request: issues.append(request.url) if not request.url.startswith(origin) else None)
    page.on("response", lambda response: issues.append(f"{response.status}: {response.url}") if response.status >= 400 else None)

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), (width, page.url)

    def nav():
        return page.get_by_role("navigation", name="Primary navigation")

    try:
        assert page.goto(url).ok
        for name in ["Discover", "Seller lab", "Affiliates", "Orders", "Build Your Software"]:
            expect(nav().get_by_role("link", name=name, exact=True)).to_be_visible()
        fits()

        # Follow the real entry link, not a preloaded direct page.
        nav().get_by_role("link", name="Build Your Software").click()
        expect(page).to_have_url(url + "build/")
        expect(page).to_have_title("Build Your Software | DistroBooth")
        expect(page.get_by_role("heading", level=1)).to_have_text("Build Your Software")
        expect(nav().get_by_role("link", name="Build Your Software")).to_have_attribute("aria-current", "page")
        expect(page.get_by_text("Placeholder only.")).to_be_visible()
        expect(page.get_by_text("Dream it. Build it. Sell it. Scale it.")).to_be_visible()
        assert page.locator("form, script, input, [href^='http']").count() == 0
        assert page.locator("meta[name=description]").get_attribute("content")
        fits()
        if output := os.getenv("BUILD_SCREENSHOT_DIR"):
            page.screenshot(path=str(Path(output) / f"build-{width}.png"), full_page=True)

        page.get_by_role("link", name="Open the Seller lab").click()
        expect(page).to_have_url(url + "#/seller")
        expect(page.get_by_text("Submit a launch", exact=True)).to_be_visible()
        nav().get_by_role("link", name="Build Your Software").click()
        page.get_by_role("link", name="Back to DistroBooth").click()
        expect(page).to_have_url(url + "#/market")
        expect(page.get_by_text("Discover launches")).to_be_visible()
        fits()
        assert not issues, issues
        print(f"PASS {width}px · build nav, placeholder, Seller lab and marketplace round trips")
    finally:
        page.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        url = f"http://127.0.0.1:{server.server_port}/site/"
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True)
            for width in (1280, 800, 390, 320):
                check(browser, url, width)
            # Independently verify a cold direct request renders without scripts.
            page = browser.new_page(java_script_enabled=False)
            assert page.goto(url + "build/").ok
            expect(page.get_by_role("heading", level=1)).to_have_text("Build Your Software")
            expect(page.get_by_role("link", name="Back to DistroBooth")).to_be_visible()
            print("PASS cold direct /build/ with JavaScript disabled")
            browser.close()
        server.shutdown()
