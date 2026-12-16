"""Run: python tests/recovery.py /path/to/offline.html"""
from smoke import Handler, root, partial, ThreadingHTTPServer, threading, sync_playwright, Path, os, sys, expect

def journey(browser,url,w):
    page=browser.new_page(viewport={"width":w,"height":790})
    page.set_default_timeout(3000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("request",lambda req: None if req.url.startswith(url) else errors.append(req.url))
    def click(t):
        page.get_by_text(t,exact=True).first.click()
    def action(t):
        page.locator('[data-do="'+t+'"]').first.click()
    def verify(t):
        expect(page.locator('body')).to_contain_text(t,timeout=3000)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), (t,w)
    def state():
        return page.evaluate('JSON.parse(localStorage.getItem("marketplace.lab.v2"))')
    page.goto(url)
    click('Seller lab')
    verify('No carts parked yet')
    click('Try direct checkout →')
    verify('Source: Seller link')
    assert not page.locator('[data-do=park-cart]').count()
    click('Discover')
    click('Try checkout')
    page.locator('[value=month]').check()
    page.locator('[name=coupon]').fill('FIRST20')
    click('Apply coupon')
    verify('Simulate $12 purchase')
    action('park-cart')
    verify('Parked cart')
    page.reload()
    verify('Prices aren’t locked')
    assert state()['recovery']['slot']=={'monthly':True,'first':True,'items':['cutroom']}
    click('Seller lab')
    click('Expire offer now')
    page.locator('.cartBtn').click()
    action('resume-cart')
    verify('Coupon expired')
    expect(page.locator('[data-do=pay]')).to_be_disabled()
    assert not state()['orders']
    click('Remove coupon')
    page.reload()
    verify('Simulate $15 purchase')
    action('pay')
    verify('Purchase complete')
    click('Seller lab')
    verify('Converted')
    assert [state()['recovery'][k] for k in ('parked','resumed','converted')]==[1,1,1]
    action('refund')
    verify('Reversed')
    assert state()['recovery']['converted']==1
    click('Try checkout')
    action('park-cart')
    verify('Parked cart')
    action('forget-cart')
    action('forget-cart')
    verify('Your cart is empty')
    assert not state()['recovery'].get('slot')
    assert not errors,errors
    page.close()
    print('PASS',w,url)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as httpd:
        threading.Thread(target=httpd.serve_forever,daemon=True).start()
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True)
            for url in [f'http://127.0.0.1:{httpd.server_port}/site/',*[Path(v).resolve().as_uri() for v in sys.argv[1:]]]:
                for w in (1280,390,320):
                    journey(browser,url,w)
            browser.close()
        httpd.shutdown()
