// Static, illustrative punch cards. Values describe the default email-only demo,
// not live customers, saved order state or configurable hybrid campaigns.
const steps = [
  [0, '$20', 'Full price'],
  [5, '$10', 'Half price'],
  [10, 'Free', 'Ready to claim']
];
const card = steps.map(([count, price, label]) => `
      <li>
        <div><b>${count} verified signups</b>
          <div class="punches" aria-hidden="true">${Array.from({length:10}, (_, i) =>
            i<count ? '<i>✓</i>' : '<i></i>').join('')}</div>
        </div>
        <div><strong>${price}</strong><small>${label}</small></div>
      </li>`).join('');

module.exports = {
  title:'What is a Viral Upsell? Referral rewards after checkout',
  description:'Compare a referral discount with an order bump and an affiliate commission. Try a $20 demo upgrade that costs $10 at five verified signups and nothing at ten.',
  content:`
  <div class="rewardStory">
    <div class="rewardLead">
      <div>
        <div class="kicker">After checkout · Buyer rewards</div>
        <h1>What is a Viral Upsell?</h1>
        <p class="answer">A Viral Upsell lets a buyer earn a discount on an optional upgrade by referring friends. In the default demo, friends sign up and verify their email. They don’t have to buy anything.</p>
        <p>The original purchase is complete. The buyer can pay for the upgrade, earn it or skip it.</p>
        <div class="actions"><a class="btn primary" href="#walkthrough">Walk through the demo ↓</a>
          <a href="#compare">Compare options</a></div>
      </div>
      <figure class="rewardCard">
        <div class="kicker">Example · Sprout</div>
        <h2>Campaign pack</h2>
        <ol>${card}</ol>
        <figcaption>One-time upgrade · USD · Default email rules</figcaption>
      </figure>
    </div>
    <h2 id="compare" tabindex="-1">Who earns what?</h2>
    <dl>
      <div><dt>Order bump</dt><dd>The buyer adds an extra item <strong>before paying</strong>. It increases the order total. No referral needed. This is a comparison, not a step in this demo.</dd></div>
      <div><dt>Viral Upsell</dt><dd>The buyer earns a lower upgrade price <strong>after paying</strong>. Five new verified signups save $10. Ten save the full $20. The original charge stays the same.</dd></div>
      <div><dt>Affiliate commission</dt><dd>A partner earns a share of an <strong>eligible sale</strong> through their link. A signup alone earns no commission. The demo records simulated commissions only.</dd></div>
    </dl>
    <aside>
      <div class="kicker">Browser sandbox · JavaScript required</div>
      <h2 id="walkthrough" tabindex="-1">Try both sides of one referral</h2>
      <ol>
        <li>Open the marketplace below and select <strong>Try the Viral Upsell</strong>. You’ll see a sample completed Sprout order.</li>
        <li>Choose <strong>Create my email signup link</strong>, then <strong>Visit as a friend</strong>. The visit alone doesn’t lower the price.</li>
        <li>Choose a fictional identity and <strong>Submit demo signup</strong>. It’s pending until you select <strong>Simulate verified email</strong>.</li>
        <li>Choose <strong>View referrer progress</strong>. Simulate the remaining signups to reach five, then ten. To redeem, choose <strong>Claim free upgrade</strong>.</li>
      </ol>
      <a href="../#/market" class="btn primary">Open marketplace demo →</a>
      <p>Keep this in one browser. No real email addresses, messages, payments or deliveries. These steps use the default verified-email mode.</p>
    </aside>
    <h2>What counts as a signup?</h2>
    <p>The friend opts in personally. Under the default rules, only a new, confirmed signup for that product counts. Clicks, pending entries, duplicates, self-referrals and purchases alone don’t count. The optional hybrid demo can add limited visit points, but visits alone never unlock a reward.</p>
    <p>Disclose the reward when sharing. Confirming an email is not permission to send promotions. Ask for separate, optional marketing consent.</p>
    <div class="sources">For sellers:
      <a href="../blog/viral-upsell-economics/">Price a referral reward</a> ·
      <a href="../blog/verified-referral-rewards/">Check signup eligibility</a> ·
      <a href="../blog/affiliate-commission-holds/">Plan affiliate payouts</a>
    </div>
  </div>`
};
