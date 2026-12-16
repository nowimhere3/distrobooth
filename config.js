// Rebrand here. Storage keys, URLs and order IDs deliberately do not use the brand.
const BRAND = Object.freeze({
  name: 'DistroBooth',
  headline: 'Sell the build. Let customers spread the word.',
  accent: '#d54224',
});
const CATALOG = [
  ['cutroom', 'Cutroom', 'Turn one recording into ready-to-post clips.', 'Content', 'Kite Studio', 39, 184, 5, '#5c49cb',
    'Drop in a long recording, choose a format and arrange the best moments on a simple timeline. Export vertical clips with captions that stay inside the frame.',
    'Desktop browser · local video files · no paid API needed', 'Studio pack', '12 caption styles, title animations and export presets.'],
  ['wave', 'Waveform', 'Polish voice tracks and trim long pauses.', 'Content', 'Sound Works', 24, 132, 9, '#1c6959',
    'Keep the voice natural with adjustable pause detection, reviewed edits and a before-and-after loudness check.',
    'Desktop browser · WAV or MP3 input', 'Mastering pack', 'Broadcast settings and a library of voice presets.'],
  ['orbit', 'Orbit', 'See which partners are bringing in customers.', 'Growth', 'Day Shift', 49, 120, 4, '#2a58bc',
    'Compare referral sources side by side, follow each handoff and find the campaigns that led to a sale.',
    'Modern browser · CSV export from your store', 'Partner pack', 'Attribution templates and monthly partner summaries.'],
  ['stack', 'Daystack', 'Sort scattered tasks into one daily plan.', 'Productivity', 'Apricot Lab', 19, 99, 8, '#b14a25',
    'Organize notes into a practical day plan. Set a time budget and move lower-priority jobs to the next open slot.',
    'Modern browser · desktop or mobile', 'Planning pack', 'A weekly review, meeting planner and focus templates.'],
  ['pulse', 'Reply Kit', 'Keep sales follow-ups from slipping away.', 'Sales', 'Oak & Lake', 29, 86, 6, '#834184',
    'See who needs a reply, gather notes and draft a short follow-up. Sending remains a separate decision in your own email app.',
    'Desktop browser · manual inbox import', 'Sales pack', 'Follow-up sequences and proposal templates.'],
  ['sprout', 'Sprout', 'Run a referral challenge for your community.', 'Growth', 'Cedar Desk', 35, 71, 7, '#43672c',
    'Build a challenge around a goal and reward verified outcomes. Review contributor progress before releasing rewards.',
    'Modern browser · community export required', 'Campaign pack', 'Launch plans and challenge layouts.'],
  ['scope', 'Scope Pad', 'Turn a client brief into an itemized quote.', 'Sales', 'Small Foundry', 22, 58, 2, '#b14b67',
    'Group a proposed project into line items, adjust unit rates and produce a tidy client estimate.',
    'Modern browser · local PDF export', 'Proposal pack', 'Quote templates and scope checklists.'],
  ['stitch', 'Stitch', 'Collect decisions from every project handoff.', 'Productivity', 'Open Desk', 18, 42, 1, '#36536c',
    'Connect related project notes and carry key decisions into a reusable briefing for your next work session.',
    'Modern browser · Markdown files', 'Briefing pack', 'Reusable kickoff prompts and handoff templates.']
].map(([id,name,line,category,maker,price,votes,fresh,color,about,needs,upgrade,perks]) =>
  Object.freeze({id,name,line,category,maker,price,votes,fresh,color,about,needs,upgrade,perks,...(id==='cutroom'?{plan:{cents:1500,period:'month'}}:{})}));
