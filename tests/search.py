"""Playwright crawl and guide round trips over a Pages-style subpath and a portable file."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urljoin
from xml.etree import ElementTree
import json, os, subprocess, sys, tempfile, threading

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def sitemap_locations():
    tree = ElementTree.parse(root / 'site/sitemap.xml')
    return [e.text for e in tree.findall('.//{*}loc')]


def crawl(browser, start):
    """Compare the sitemap with the actual HTML links; JavaScript deliberately off."""
    page = browser.new_page(java_script_enabled=False, viewport={'width': 320, 'height': 900})
    locations = sitemap_locations()
    assert len(set(locations)) == len(locations) >= 6
    base = locations[0]
    assert base.startswith('https://') and '#' not in base and '?' not in base
    seen, titles, snippets = set(), set(), set()
    queue = [start]
    while queue:
        local = queue.pop()
        if local in seen:
            continue
        seen.add(local)
        assert local.startswith(start) and local.endswith('/')
        response = page.goto(local)
        assert response.ok and page.url == local, local
        public = urljoin(base, local[len(start):])
        assert public in locations, public
        assert page.locator('link[rel=canonical]').get_attribute('href') == public
        assert page.locator('meta[property="og:url"]').get_attribute('content') == public
        schema = json.loads(page.locator('script[type="application/ld+json"]').text_content())
        assert schema['url'] == public and schema['name'] == page.title()
        assert schema['@type'] in ('WebPage', 'Blog', 'BlogPosting')
        assert schema['description'] == page.locator('meta[name=description]').get_attribute('content')
        titles.add(page.title())
        snippets.add(schema['description'])
        assert page.locator('h1').count() == 1
        assert page.locator('.answer').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if local == start + 'viral-upsell/':
            assert schema['@type'] == 'WebPage'
            expect(page.locator('dt')).to_have_text(['Order bump', 'Viral Upsell', 'Affiliate commission'])
            expect(page.locator('.rewardCard strong')).to_have_text(['$20', '$10', 'Free'])
            assert page.locator('script:not([type="application/ld+json"])').count() == 0
            for anchor in ('compare', 'walkthrough'):
                page.locator(f'a[href="#{anchor}"]').click()
                expect(page.locator('#' + anchor)).to_be_in_viewport()
        if schema['@type'] == 'BlogPosting':
            assert schema['headline'] == page.locator('h1').inner_text()
            assert schema['datePublished'] == page.locator('time').get_attribute('datetime')
            assert schema['author']['name'] in page.locator('.byline').inner_text()
            assert page.locator('article a[href^="https://"]').count() >= 2
        queue.extend(href for href in page.locator('a').evaluate_all('(a)=>a.map(x=>x.href)')
                     if href.startswith(start) and '#' not in href)
    assert len(seen) == len(locations) == len(titles) == len(snippets)
    print('PASS: linked public paths, no JavaScript, 320px:', len(seen))
    page.close()


def navigate(browser, start, width):
    page = browser.new_page(viewport={'width': width, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(3000)
    page.goto(start)
    page.get_by_role('link', name='Blog', exact=True).first.click()
    expect(page.locator('.guideCard')).to_have_count(sum('/blog/' in url and not url.endswith('/blog/') for url in sitemap_locations()))
    page.locator('.guideCard').first.click()
    expect(page.locator('article h1')).to_contain_text('email referrals')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('.sources a').first.click()
    expect(page.locator('article h1')).to_contain_text('affiliate commissions')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('article aside a').click()
    expect(page.locator('#enroll')).to_be_visible()
    page.get_by_role('link', name='Blog', exact=True).first.click()
    page.locator('.guideCard').filter(has_text='How many verified referrals').click()
    expect(page.locator('article .answer')).to_contain_text('a $10 discount takes five signups')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('article aside a').click()
    page.locator('[data-do="preview-viral"]').first.click()
    page.locator('[data-do="join"]').click()
    for count, price in [(0, '$20'), (5, '$10'), (10, 'Free')]:
        expect(page.locator('.milestones strong')).to_have_text(f'{count} verified email signups')
        expect(page.locator('.milestones b')).to_have_text(f'{price} now')
        if count < 10:
            page.locator('[data-do="milestone"]').click()
    assert not errors, errors
    print('PASS: Blog → referrals → affiliate demo; pricing guide → $20 → $10 → Free', width, start)
    page.close()



def feature(browser, start, width):
    page = browser.new_page(viewport={'width': width, 'height': 860})
    page.set_default_timeout(3000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: None if req.url.startswith(start) else errors.append(req.url))

    def use(target):
        expect(target).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
        for _ in range(40):
            page.keyboard.press('Tab')
            if target.evaluate('el=>el===document.activeElement'):
                assert target.evaluate('el=>getComputedStyle(el).outlineStyle != "none"')
                page.keyboard.press('Enter')
                return
        raise AssertionError(f'Cannot tab to {target} on {page.url}')

    def action(key):
        use(page.locator(f'[data-do="{key}"]').first)

    page.goto(start)
    use(page.locator('.rewardLearn'))
    expect(page.locator('.rewardStory h1')).to_have_text('What is a Viral Upsell?')
    use(page.get_by_role('link', name='Compare options'))
    expect(page.locator('#compare')).to_be_focused()
    page.go_back()
    use(page.get_by_role('link', name='Walk through the demo'))
    expect(page.locator('#walkthrough')).to_be_focused()
    use(page.get_by_role('link', name='Open marketplace demo'))
    action('preview-viral')
    expect(page.locator('.milestones b')).to_have_text('$20 now')
    action('join')
    action('friend')
    use(page.locator('#signup button'))
    expect(page.locator('main h1')).to_have_text('Verification pending')
    action('verify')
    use(page.get_by_role('link', name='View referrer progress'))
    expect(page.locator('.milestones strong')).to_have_text('1 verified email signup')
    for count, price in [(5, '$10'), (10, 'Free')]:
        action('milestone')
        expect(page.locator('.milestones strong')).to_have_text(f'{count} verified email signups')
        expect(page.locator('.milestones b')).to_have_text(f'{price} now')
    action('upgrade')
    expect(page.locator('main')).to_contain_text('Campaign pack')
    expect(page.locator('main')).to_contain_text('Receipt')
    assert not errors, errors
    print('PASS: keyboard feature page → sample order → simulated verification → free receipt', width, start)
    page.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as temp, ThreadingHTTPServer(
            ('127.0.0.1', 0), partial(Quiet, directory=str(root))) as httpd:
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        start = f'http://127.0.0.1:{httpd.server_port}/site/'
        bundle = Path(temp) / 'preview.html'
        subprocess.run([sys.executable, str(root / 'tools/bundle.py'), str(bundle)], check=True)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), headless=True)
            crawl(browser, start)
            for url in (start, bundle.as_uri()):
                for w in (320, 390, 1280):
                    feature(browser, url, w)
                    navigate(browser, url, w)
            browser.close()
        httpd.shutdown()
