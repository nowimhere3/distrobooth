"""First-purchase rehearsal: run like smoke.py, optionally giving the offline HTML path."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import os, sys, threading
from playwright.sync_api import sync_playwright, expect
from smoke import Handler, root

def run(browser, url, width):
    page = browser.new_page(viewport={"width":width,"height":850})
    page.set_default_timeout(2800)
    errors=[]
    page.on("pageerror", lambda err:errors.append(str(err)))
    page.on("request", lambda req: None if req.method=="GET" and req.url.startswith(url) else errors.append(req.url))
    find=page.locator
    def text(label):
        expect(find('#content')).to_contain_text(label,timeout=2400)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width, label)
    def act(action):
        find('[data-do="first-'+action+'"]').click()
    def stored():
        return page.evaluate("localStorage.getItem('marketplace.lab.v2')")
    def jump(route):
        page.goto(url+'#/'+route)
    try:
        jump('market')
        find('[data-do="vote"]').first.click()
        baseline=stored()
        assert baseline
        jump('first/cutroom')
        text('reward is off')
        jump('seller')
        text('Cutroom · First-purchase reward')
        act('enable')
        find('.firstSettings a').click()
        text('Review now · $39')
        assert not find('#content input, #content form').count()
        act('review')
        text('Confirm demo · $39')
        act('back')
        act('signup')
        text('1 pending')
        text('0 of 4 verified')
        page.reload()
        text('Verify demo signup 1')
        act('verify')
        text('1 of 4 verified')
        act('signup')
        act('verify')
        text('Review now · $19.50')
        find('.firstPage .back').click()
        text('Seller lab')
        find('#campaignSku').select_option('wave')
        text('Waveform · First-purchase reward')
        text('Enable first-purchase reward')
        act('enable')
        find('.firstSettings a').click()
        text('0 of 4 verified')
        text('Review now · $24')
        act('review')
        text('Confirm demo · $24')
        act('confirm')
        text('Rehearsal complete')
        jump('p/cutroom')
        find('a[href="#/first/cutroom"]').click()
        text('2 of 4 verified')
        act('review')
        text('Confirm demo · $19.50')
        page.reload()
        text('Review now · $19.50')
        for i in (3,4):
            act('signup')
            text('Verify demo signup '+str(i))
            act('verify')
        text('4 of 4 verified')
        text('Review free license')
        act('review')
        text('No payment method required')
        # A simulated seller change in the same browser invalidates a held review.
        page.evaluate('''() => {
            const key="marketplace.first-reward.v1";
            const book=JSON.parse(localStorage.getItem(key));
            book.cutroom.revision++;
            localStorage.setItem(key,JSON.stringify(book));
        }''')
        act('confirm')
        text('Review free license')
        act('review')
        act('confirm')
        text('Rehearsal complete')
        text('Free')
        assert not find('[data-do="first-confirm"]').count()
        page.reload()
        text('Rehearsal complete')
        act('restart')
        text('0 of 4 verified')
        jump('seller')
        find('#campaignSku').select_option('cutroom')
        act('disable')
        jump('first/cutroom')
        text('reward is off')
        assert stored()==baseline
        assert not errors,errors
        print("PASS first reward",width,url)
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
