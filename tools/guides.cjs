// Editorial source. One concrete question per page. No customer records or live offers.
module.exports = [
  {
    slug:'verified-referral-rewards',
    topic:'Buyer referrals',
    date:'2026-12-16',
    question:'How do I reward email referrals without paying for clicks?',
    description:'Count confirmed signups, separate reward delivery from email delivery and test the cost of a discount with a $20 upgrade.',
    answer:'Give each buyer a personal link. Count a new signup once, after the friend confirms their own email. Show visits and pending signups separately. Let buyers claim the upgrade from their receipt, even if the reward email never arrives.',
    steps:[['8','visits'],['6','forms submitted'],['4','verified signups']],
    caption:'Example: one duplicate and one unconfirmed address leave four credits. With a five-signup target, the buyer still needs one more.',
    copy:`
<h2>Make a promise you can keep</h2>
<p>Try this wording on a one-time add-on: “Five friends who sign up and confirm their email get you half off. Ten make it free. They don’t need to buy anything.” Offer a normal purchase and a clear way to skip. Deliver the original order either way.</p>
<p>Let the buyer explain what they earn when sharing. A friend should enter their own address and see what they’re signing up for. Keep order delivery separate from permission to send future deals.</p>
<h2>Track three different events</h2>
<ol>
<li><strong>Visit.</strong> A link opened. That could be a preview service or a repeat visitor. No credit in this campaign.</li>
<li><strong>Pending signup.</strong> The friend submitted a form. A confirmation step, like the one described in <a href="https://www.beehiiv.com/support/article/13090848486551-referral-program-faq">beehiiv’s referral FAQ</a>, helps screen out unconfirmed addresses.</li>
<li><strong>Verified signup.</strong> Check that the confirmation belongs to this campaign, the address is new and the buyer didn’t refer themselves. Replaying a confirmation must not award a second credit. A shared network alone doesn’t prove fraud.</li>
</ol>
<h2>Put a price on the experiment</h2>
<p>A $20 pack discounted to $10 at five signups gives up $2 of list price per confirmed email. At ten signups the free pack still gives up $2 per signup. That’s a design budget, not actual acquisition cost: some buyers would have skipped the pack. Compare net revenue and retained signups against a group offered only the normal add-on.</p>
<h2>Don’t make the inbox the only way in</h2>
<p>A <a href="https://www.reddit.com/r/beehiiv/comments/1d416mj/delivery_issues_with_referral_reward_emails/">publisher reported missed reward emails</a>. One report can’t tell us how common that is. It does suggest a useful test: if the confirmation succeeds but the reward notification fails, can the buyer still redeem from their order? Save the earned status before sending a notification. Retry the message, not the reward.</p>`,
    demo:'Choose “Try the Viral Upsell” in a fresh demo, then visit as a friend. Submit a sample signup, check the pending count and simulate verification. Try the same alias twice. Only one should qualify. This uses fictional addresses and sends no mail.',
    cta:'Open the referral demo', route:'market',
  },
  {
    slug:'affiliate-commission-holds',
    topic:'Affiliate payouts',
    date:'2026-12-16',
    question:'How long should I hold affiliate commissions before payout?',
    description:'Start with the refund window. Use a two-tier $39 sale to test refunds before and after an affiliate payment.',
    answer:'Start with your standard refund window, then release eligible commissions on the next scheduled payout. Show partners both dates. Decide in writing how late refunds affect already-paid balances before anyone sends a customer.',
    steps:[['$39','eligible sale'],['$7.80','20% direct'],['$1.95','5% sponsor']],
    caption:'Example in USD. The sponsor earns 5% of the qualifying sale, not 5% of the direct commission. A full reversal removes $9.75 across both tiers.',
    copy:`
<h2>Write down two dates, not one</h2>
<p>Suppose you allow 30 days for refunds. Keep each commission pending for those 30 days. If the window closes on Tuesday and Friday is payout day, show Friday as the expected payout, not Tuesday. Specify the time zone and what happens if the payment is disputed. Thirty days is an example, not a universal rule.</p>
<p>An <a href="https://www.reddit.com/r/AffiliateMarket/comments/1xzmmqe/how_long_do_you_hold_commissions_before_paying/">affiliate community discussion</a> poses a useful edge case: the refund arrives after payout. It’s a scenario to test, not evidence for an industry average.</p>
<h2>Test the same sale twice</h2>
<ol>
<li><strong>Before payout.</strong> For a full refund of the $39 example, reverse the pending $7.80 and $1.95 entries. Keep the original sale visible. A second copy of the refund notification should have no effect.</li>
<li><strong>After payout.</strong> Record separate adjustments linked to the same sale. Show the partner why their balance changed. If the agreement permits an offset, apply it to future earnings. Otherwise route it for review. Never mark cash as recovered just because a balance changed.</li>
</ol>
<h2>Check what your provider actually does</h2>
<p><a href="https://gumroad.com/help/article/249-affiliate-faq">Gumroad’s affiliate guide</a> describes how a refund can leave a previously paid affiliate with a negative balance. <a href="https://support.thrivecart.com/help/how-are-commissions-paid-to-your-affiliates/">ThriveCart’s payout guide</a> describes delayed payments and attempted recovery through its PayPal integration. An attempted recovery is not a guarantee.</p>
<h2>Give partners a rule they can repeat</h2>
<p>Publish the commission base, eligible products, direct and sponsor rates, refund window and payout day. Address partial refunds and renewals explicitly. A buyer earning an upgrade for a signup is a different program: don’t create a sales commission for the same signup.</p>`,
    demo:'Join as an affiliate, invite a second affiliate and make a sample one-time sale through the second partner’s link. Refund it in Seller lab. Look for both reversals. The demo models the ledger, not a payout schedule or the recovery of real money.',
    cta:'Open the affiliate demo', route:'partners',
  }
];
