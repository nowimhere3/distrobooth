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
        text('Discover launches')
        act('vote')
        text('185')
        act('save')
        click('Saved')
        assert find('article').count()==1
        click('All')
        find('#query').fill('orbit')
        assert find('article').count()==1
        find('#query').fill('')
        click('Explore product')
        text('One-time license')
        act('add')
        text('Your cart')
        click('Checkout')
        click('PayPal')
        act('pay')
        text('via PayPal')
        click('Not now · See referral option')
        text('Viral upsell')
        act('join')
        text('Your referral link')
        act('friend')
        text('Referral by Alex')
        act('buy')
        text('Test checkout')
        act('pay')
        text('Qualified referral')
        click('View referrer progress')
        text('1 qualified purchase')
        act('milestone')
        text('5 qualified purchases')
        act('milestone')
        text('10 qualified purchases')
        act('upgrade')
        text('Receipt')
        text('Studio pack')
        page.reload()
        text('Receipt')
        click('Seller lab')
        act('refund')
        text('Reward needs review')
        find('input[name=name]').fill('Sample')
        find('textarea').fill('<img src=bad>')
        click('Submit for demo review')
        text('Pending review')
        assert find('img').count()==0
        click('Try direct checkout →')
        text('Seller link')
        click('Seller lab')
        act('reset')
        act('reset')
        text('No orders yet')
        click('Affiliates')
        click('Sign up as an affiliate')
        text('Sam')
        click('Test invite as a new affiliate →')
        text('Invitation from Sam')
        find('[name=agree]').check()
        click('Sign up as an affiliate')
        text('Sponsor: Sam')
        click('Test buyer checkout →')
        text('Referred by Jo')
        act('buy')
        text('Test checkout')
        act('pay')
        text('Purchase complete')
        click('Skip everything and view receipt')
        text('Source: partner')
        click('Seller lab')
        text('Sam · Tier 2')
        text('Jo · Tier 1')
        text('$7.80')
        text('$1.95')
        act('refund')
        text('T2 commission reversed')
        click('Affiliates')
        text('Direct $0 · Tier 2 $0')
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
