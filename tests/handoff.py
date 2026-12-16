"""Seller handoff coverage: launch with the same arguments as smoke.py."""
from smoke import Handler, root, ThreadingHTTPServer, partial, threading, sys, os, Path, sync_playwright, expect
import re

def run(browser,url,width):
    page=browser.new_page(viewport={"width":width,"height":850})
    page.set_default_timeout(2700)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:None if r.url.startswith(url) else errors.append(r.url))
    def click(label):
        page.get_by_text(label,exact=True).first.click()
    def check(text):
        expect(page.locator("body")).to_contain_text(text,timeout=2400)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,text)
    def act(action):
        page.locator('[data-do="'+action+'"]').first.click()
    def start():
        click("Seller lab")
        page.locator('#sku').select_option('cutroom')
        expect(page.locator('#sellerPage')).to_have_value('preview')
        click("Try direct checkout →")
        check("Test checkout")
        act("pay")
        check("Seller page preview · Same browser only")
        assert re.fullmatch(r'#/handoff/[0-9a-f]{32}',page.url.split(url)[1]),page.url
        assert 'Alex' not in page.locator('#sellerPreview').inner_text()
        return page.url
    try:
        page.goto(url+'#/seller')
        page.locator('#sellerPage').select_option('preview')
        page.reload()
        ref=start()
        page.reload()
        check("Studio pack")
        page.goto(ref+'?price=0')
        check("Seller preview unavailable")
        page.goto(ref)
        check("$20 USD")
        click("Skip and view receipt")
        check('Total · USD')
        check('$39')
        page.goto(ref)
        check("Seller preview unavailable")
        start()
        click("Review add-on on DistroBooth")
        check("Buy add-on · $20")
        act("upgrade")
        check("$59")
        ref=start()
        click("See referral rewards")
        check('Earn your studio pack')
        act('join')
        act('milestone')
        check('5 verified email signups')
        act('upgrade')
        check('$49')
        page.goto(ref)
        check("Seller preview unavailable")
        ref=start()
        click('Seller lab')
        act('refund')
        page.goto(ref)
        check("Seller preview unavailable")
        ref=start()
        page.evaluate('''() => {const now=Date.now();Date.now=()=>now+16*60*1000}''')
        click("See referral rewards")
        check("Seller preview unavailable")
        assert not errors,errors
        print('PASS seller handoff',width,url)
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
