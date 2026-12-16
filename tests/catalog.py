"""Discovery + keyboard comparison checks for HTTP subpaths and optional offline bundles."""
from smoke import Handler, root, sync_playwright, expect, ThreadingHTTPServer, partial, threading, os, Path, sys

def check(browser,url,width):
    page=browser.new_page(viewport={'width':width,'height':820})
    page.set_default_timeout(3000)
    errors=[]
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request',lambda req: None if req.url.startswith(url) else errors.append(req.url))
    find=page.locator
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(url,width)
    def hit(selector):
        find(selector).focus()
        page.keyboard.press('Enter')
    try:
        page.goto(url)
        fits()
        expect(find('article')).to_have_count(8)
        find('#query').fill('WAV MP3')
        expect(find('article')).to_have_count(1)
        hit('[data-do=compare][data-value=wave]')
        expect(find('#compareTray')).to_contain_text('1/2')
        find('#planFilter').select_option('monthly')
        expect(find('#results')).to_contain_text('No matches')
        fits()
        hit('[data-do=clear]')
        expect(find('#query')).to_be_focused()
        expect(find('[data-value=wave][data-do=compare]')).to_have_attribute('aria-pressed','true')
        find('#planFilter').select_option('budget')
        expect(find('article')).to_have_count(4)
        find('#sort').select_option(label='Lowest price')
        expect(find('article').first).to_contain_text('Stitch')
        find('#planFilter').select_option('monthly')
        expect(find('article')).to_have_count(1)
        hit('[data-do=compare][data-value=cutroom]')
        dialog=find('#comparison')
        expect(dialog).to_be_visible()
        for label in ('WAV or MP3 input','$24','$39','$15/month','Not offered','Mastering pack · $20','Studio pack · $20'):
            expect(dialog).to_contain_text(label)
        fits()
        assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth')
        if os.getenv('CATALOG_PROOF'):
            page.screenshot(path=f'/tmp/catalog-proof-{width}.png')
        page.keyboard.press('Escape')
        expect(dialog).to_be_hidden()
        expect(find('[data-do=compare][data-value=cutroom]')).to_be_focused()
        find('#planFilter').select_option('any')
        hit('[data-do=filter][data-value=Growth]')
        expect(find('article')).to_have_count(2)
        expect(find('#compareTray')).to_contain_text('2/2')
        fits()
        hit('#compareTray [data-do=show-pair]')
        expect(dialog).to_contain_text('Cutroom')
        assert page.evaluate("localStorage.getItem('marketplace.lab.v2')===null")
        dialog.get_by_role('link',name='View Waveform').click()
        expect(find('.split h1')).to_have_text('Waveform')
        find('nav a[href="#/market"]').click()
        expect(find('#compareTray')).to_contain_text('2/2')
        hit('[data-do=unpick][data-value=wave]')
        hit('[data-do=compare][data-value=sprout]')
        expect(dialog).to_contain_text('Campaign pack')
        expect(dialog).not_to_contain_text('Mastering pack')
        hit('[data-do=close-pair]')
        expect(dialog).to_be_hidden()
        expect(find('[data-do=preview-viral]')).to_be_visible()
        fits()
        assert not errors, errors
        print('PASS',width,url)
    finally:
        page.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True)
            for url in [f'http://127.0.0.1:{server.server_port}/site/',*[Path(x).resolve().as_uri() for x in sys.argv[1:]]]:
                for width in (1280,390,320):
                    check(browser,url,width)
            browser.close()
        server.shutdown()
