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
        expect(find('[data-do=upgrade]')).to_contain_text('Buy add-on · $20')
        click('Refer for a discount')
        text('Viral upsell')
        act('join')
        text('Your referral link')
        act('friend')
        text('Referral by Alex')
        act('buy')
        text('Test checkout')
        act('pay')
        text('no purchase is needed')
        click('View referrer progress')
        text('0 verified email signups')
        act('friend')
        click('Submit demo signup')
        text('Verification pending')
        click('Simulate verified email')
        click('View referrer progress')
        text('1 verified email signup')
        act('milestone')
        text('5 verified email signups')
        act('milestone')
        text('10 verified email signups')
        act('upgrade')
        text('Receipt')
        text('Studio pack')
        page.reload()
        text('Receipt')
        click('Seller lab')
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
        text('Join once. Promote any eligible listing.')
        assert find('#enroll select').count()==1
        assert find('#enroll select').first.get_attribute('name')=='alias'
        assert find('[name=listing],#promote').count()==0
        click('Sign up as an affiliate')
        text('Affiliate dashboard')
        text('Product links · 0')
        assert find('input[aria-label$="Sales link"]').count()==0
        click('Invite an affiliate · Optional tier 2')
        assert '#/partners/join?invite=' in find('[aria-label="Global affiliate invite"]').input_value()
        click('Test invite as a new affiliate →')
        text('Invitation from Sam')
        assert find('#enroll select').count()==1
        assert find('[name=listing],#promote').count()==0
        find('[name=agree]').check()
        click('Sign up as an affiliate')
        text('Sponsor: Sam')
        assert find('input[aria-label$="Sales link"]').count()==0
        # Generate links to two different listings using Jo's single affiliation.
        jo=page.get_by_role('region',name='Jo affiliate account')
        jo.get_by_role('link',name='Create a product link').click()
        text('Affiliate offers · Jo')
        find('[name=listing]').select_option('wave')
        click('Generate sales link')
        expect(jo.get_by_label('Waveform · Sales link')).to_be_visible()
        jo.get_by_role('link',name='Create a product link').click()
        assert find('option[value=wave]').count()==0
        find('[name=listing]').select_option('cutroom')
        click('Generate sales link')
        text('Product links · 2')
        expect(jo.get_by_label('Cutroom · Sales link')).to_be_visible()
        assert page.evaluate('JSON.parse(localStorage.getItem("marketplace.lab.v2")).partners.length')==2
        jo.get_by_role('link',name='Test buyer checkout →').last.click()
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
        # V2: direct viral-preview entry, signup review, campaign reporting.
        click('Discover')
        click('Try the Viral Upsell')
        text('Earn your campaign pack')
        act('join')
        act('friend')
        find('select[name=alias]').select_option('Sam')
        click('Submit demo signup')
        text('Verification pending')
        click('See campaign report')
        text('Sprout · Campaign report')
        text('0 qualified')
        text('1 pending verification')
        click('Test verification →')
        click('Simulate verified email')
        text('Qualified signup')
        click('View referrer progress')
        text('1 verified email signup')
        act('friend')
        find('select[name=alias]').select_option('Sam')
        click('Submit demo signup')
        text('Duplicate signup')
        click('See campaign report')
        find('[data-do=report][data-value=blocked]').click()
        text('Leads Blocked · 1')
        text('Duplicate signup')
        find('[data-do=report][data-value=timeline]').click()
        text('Signup verified')
        text('Signup blocked')
        find('#referralMode').select_option('hybrid')
        click('Test this campaign')
        text('Hybrid demo')
        act('join')
        act('friend')
        click('Simulate repeat visit as same friend')
        click('Submit demo signup')
        text('Verification pending')
        click('View referrer progress')
        text('1 point · 1/10')
        act('friend')
        click('Submit demo signup')
        click('Simulate verified email')
        click('View referrer progress')
        text('11 points')  # the confirmed visitor’s 1 point becomes 10, the other visitor stays at 1
        click('Discover')
        click('Try checkout')
        find('input[name=billing][value=month]').check()
        page.locator('input[name=coupon]').fill('EXPIRED20')
        click('Apply coupon')
        text('Coupon expired')
        expect(find('[data-do=pay]')).to_be_disabled()
        page.locator('input[name=coupon]').fill('FIRST20')
        click('Apply coupon')
        text('$12')
        text('$15 per subsequent month')
        act('pay')
        click('Skip everything and view receipt')
        text('FIRST20 · first month only')
        text('Sandbox fulfillment')
        key_input = page.get_by_role('textbox', name='Your demo software key')
        key=key_input.input_value()
        assert key.startswith('DB-DEMO-')
        click('Check demo key access')
        text('Sandbox validation: Active.')
        click('Simulate next monthly renewal')
        text('· Renewal')
        assert key_input.input_value()==key
        click('Cancel demo subscription')
        text('Canceled · no future renewals')
        text('Software access stays active until')
        assert find('[data-do=renew]').count()==0
        page.reload()
        assert key_input.input_value()==key
        receipt=page.url
        record=receipt.split('/')[-1]
        cutoff=page.evaluate('''id=>JSON.parse(localStorage.getItem("marketplace.lab.v2")).orders.find(o=>o.id===id).entitlement.paidThrough''',record)
        from datetime import datetime,timezone
        page.clock.set_fixed_time(datetime.fromtimestamp(cutoff/1000,tz=timezone.utc))
        page.reload()
        text('Expired')
        assert key_input.count()==0
        page.clock.set_fixed_time(datetime.now(timezone.utc))
        # Compare refunds and a deliberate seller revoke on two distinct test subscriptions.
        click('Discover')
        click('Try checkout')
        find('input[name=billing][value=month]').check()
        act('pay')
        click('Skip everything and view receipt')
        revoked_receipt=page.url
        suffix=key_input.input_value()[-6:]
        click('Seller lab')
        find('#keyQuery').fill(suffix)
        expect(find('.entitlementRow')).to_have_count(1)
        click('Revoke access')
        expect(find('.entitlementStatus')).not_to_have_count(0)
        click('Confirm revoke + stop renewals')
        text('Revoked by seller')
        page.goto(revoked_receipt)
        text('Revoked by seller')
        assert key_input.count()==0
        assert find('[data-do=renew]').count()==0
        click('Discover')
        click('Try checkout')
        find('input[name=billing][value=month]').check()
        act('pay')
        click('Skip everything and view receipt')
        refund_receipt=page.url
        click('Seller lab')
        act('refund')  # newest order in the order ledger
        page.goto(refund_receipt)
        text('Access revoked · refund')
        assert key_input.count()==0
        assert find('[data-do=renew]').count()==0
        click('Seller lab')
        click('Set cutoff 10 minutes from now')
        text('Launch offer ends in')
        click('Expire offer now')
        text('Launch offer ended')
        page.reload()
        text('Launch offer ended')
        click('Discover')
        click('Try checkout')
        page.locator('input[name=coupon]').fill('FIRST20')
        click('Apply coupon')
        text('Coupon expired')
        expect(find('[data-do=pay]')).to_be_disabled()
        click('Remove coupon')
        expect(find('[data-do=pay]')).to_be_enabled()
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
