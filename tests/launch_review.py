"""Run from repo root: CHROMIUM=/path/to/chrome python tests/launch_review.py [offline.html]"""
from smoke import Handler, ThreadingHTTPServer, partial, root, threading, sync_playwright, expect, Path, os, sys

def run(browser, url, width):
    page=browser.new_page(viewport={'width':width,'height':850})
    page.set_default_timeout(2400)
    errors=[]
    page.on("pageerror", lambda e: errors.append(str(e)))
    find=page.locator
    def click(s):
        page.get_by_role('button', name=s, exact=True).click()
    def check(s):
        expect(find('#launchQueue')).to_contain_text(s, timeout=2400)
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    page.goto(url+'#/seller')
    expect(find('#draft [value=submit]')).to_be_disabled()
    find('#draft input[name=name]').fill('Demo <img src=x>')
    click('Save draft')
    check('Draft · v1')
    click('Edit launch')
    find('#draft textarea').fill('A draft that is ready to review.')
    click('Submit for demo review')
    check('Pending review · v2')
    click('Request changes')
    check('Rewrite the benefit')
    click('Edit launch')
    expect(find('#draft [value=submit]')).to_be_disabled()
    find('#draft textarea').fill('Remove silence from your recorded interview with a single click.')
    click('Resubmit for review')
    check('Pending review · v4')
    click('Approve demo')
    check('Approved · demo only')
    page.reload()
    check('Not listed or scheduled.')
    assert not find('#launchQueue button,img').count()
    assert not errors,errors
    print('PASS launch',url,width)
    page.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True)
            for url in [f'http://127.0.0.1:{server.server_port}/site/']+[Path(f).resolve().as_uri() for f in sys.argv[1:]]:
                for width in [320,390,1280]:
                    run(browser,url,width)
            browser.close()
        server.shutdown()
