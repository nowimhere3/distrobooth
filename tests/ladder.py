"""Browser acceptance tests. Requires Playwright Python and Chromium, not used by the app."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os, sys, threading
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run(browser, url, width):
    page = browser.new_page(viewport={"width":width,"height":850})
    page.set_default_timeout(2400)
    errors=[]
    page.on("pageerror", lambda err:errors.append(str(err)))
    page.on("request", lambda req: None if req.url.startswith(url) else errors.append(req.url))
    find=page.locator
    def text(value):
        expect(find('body')).to_contain_text(value, timeout=2400)
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'), (page.url,width)
    def click(label):
        page.get_by_text(label,exact=True).first.click()
    def act(key):
        find('[data-do="'+key+'"]').first.click()
    try:
        page.goto(url)
        click('Seller lab')
        f=find('#ladder')
        expect(f).to_contain_text('$20 → $10 → $0')
        f.locator('[name=threshold]').fill('2')
        f.locator('[name=free]').fill('2')
        expect(f.locator('button')).to_be_disabled()
        f.locator('[name=free]').fill('4')
        f.locator('[name=percent]').fill('35')
        text('$20 → $13 → $0')
        click('Save reward ladder')
        text('Saved for new links')
        click('Test this campaign')
        text('2 emails · 35% off')
        act('join')
        text('Your referral link')
        old=page.url
        click('Seller lab')
        f.locator('[name=percent]').fill('75')
        f.locator('[name=free]').fill('3')
        click('Save reward ladder')
        text('Saved for new links')
        page.goto(old)
        page.reload()
        text('4 emails · Free')
        act('milestone')
        text('2 verified email signups')
        text('$13 now')
        click('Simulate $13 upgrade')
        text('Receipt')
        text('$52')
        click('Seller lab')
        click('Test this campaign')
        text('2 emails · 75% off')
        act('join')
        act('milestone')
        text('$5 now')
        act('milestone')
        text('Free now')
        click('Claim free upgrade')
        text('Receipt')
        text('$39')
        assert page.evaluate('JSON.parse(localStorage.getItem("marketplace.lab.v2")).orders[0].upgrade.cents')==0
        assert not errors, errors
        print('PASS',width,url)
    except Exception:
        print(page.url, errors, find("body").inner_text()[:900])
        raise
    finally:
        page.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as httpd:
        threading.Thread(target=httpd.serve_forever,daemon=True).start()
        urls=[f'http://127.0.0.1:{httpd.server_port}/site/']
        urls.extend(Path(arg).resolve().as_uri() for arg in sys.argv[1:])
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True)
            for url in urls:
                for w in (1280,390,320):
                    run(browser,url,w)
            browser.close()
        httpd.shutdown()
