"""Run like smoke.py, with an optional path to an offline bundle."""
from smoke import Handler,root,partial,ThreadingHTTPServer,threading,Path,sys,os,sync_playwright,expect

def run(browser,url,width):
    page=browser.new_page(viewport={"width":width,"height":885},timezone_id="America/Edmonton")
    page.set_default_timeout(3300)
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.on("request",lambda req:None if req.url.startswith(url) else errors.append(req.url))
    page.clock.set_fixed_time('2028-01-31T19:01:15.000Z')
    page.goto(url)
    def action(label):
        page.get_by_text(label,exact=True).first.click()
    find=page.locator
    pay=find('[data-do=pay]')
    agree=find('#acceptMonthly')
    def visible(text):
        expect(find('body')).to_contain_text(text)
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    action('Seller lab')
    action('Set cutoff 10 minutes from now')
    action('Try checkout')
    expect(pay).to_be_enabled()
    expect(agree).to_have_count(0)
    find('[value=month]').check()
    expect(agree).not_to_be_checked()
    expect(pay).to_be_disabled()
    agree.check()
    expect(pay).to_be_enabled()
    find('#buyer').select_option(label='Sam')
    expect(agree).not_to_be_checked()
    agree.check()
    find('[value=PayPal]').check()
    expect(agree).not_to_be_checked()
    agree.check()
    find('[name=coupon]').fill('FIRST20')
    expect(pay).to_be_disabled()
    expect(agree).to_be_disabled()
    action('Apply coupon')
    expect(pay).to_be_disabled()
    visible('$12 for month one')
    visible('2028-01-31 19:11:15.000 UTC')
    visible('Next test billing date: 2028-02-29 UTC')
    visible('$12 now, then $15/month until canceled')
    agree.check()
    page.clock.set_fixed_time('2028-01-31T19:11:15.000Z')
    visible('Coupon expired')
    expect(pay).to_be_disabled()
    action('Remove coupon')
    visible('$15 for month one')
    expect(agree).not_to_be_checked()
    agree.check()
    find('[value=once]').check()
    expect(pay).to_be_enabled()
    expect(pay).to_contain_text('$39')
    expect(agree).to_have_count(0)
    find('[value=month]').check()
    expect(pay).to_be_disabled()
    agree.check()
    pay.click()
    action('Skip everything and view receipt')
    visible('Next test billing date: 2028-02-29 UTC')
    visible('$15 via PayPal')
    action('Simulate next monthly renewal')
    visible('Next test billing date: 2028-03-31 UTC')
    action('Cancel demo subscription')
    visible('Canceled · no future renewals')
    expect(find('[data-do=renew]')).to_have_count(0)
    assert not errors,errors
    page.close()
    print('PASS monthly schedule',width,url)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        urls=[f'http://127.0.0.1:{server.server_port}/site/']
        urls.extend(Path(arg).resolve().as_uri() for arg in sys.argv[1:])
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True)
            for url in urls:
                for width in (1280,390,320):
                    run(browser,url,width)
            browser.close()
        server.shutdown()
