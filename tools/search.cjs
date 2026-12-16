// Build plain HTML and sitemap from trusted, checked-in editorial copy. No network.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const guides = require('./guides.cjs');
const feature = require('./viral-upsell.cjs');
const dir = path.resolve(__dirname, '../site');
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const brand = vm.runInNewContext(read('config.js') + '\nBRAND');
const base = new URL(process.env.SITE_URL || 'https://nowimhere3.github.io/distrobooth/');
if (base.protocol!=='https:' || base.search || base.hash || base.username || base.password ||
    !base.pathname.endsWith('/')) throw Error('SITE_URL must be a public HTTPS directory URL ending in /');
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const url = route => new URL(route,base).href;
const name = escape(brand.name);
const featurePath = 'viral-upsell/';
const paths = ['', featurePath, 'blog/', ...guides.map(g=>'blog/'+g.slug+'/')];
if(new Set(paths).size!==paths.length || guides.some(g=>!/^[-a-z0-9]+$/.test(g.slug))) throw Error('Duplicate or invalid slug');
function write(file, data) {
  if(process.argv.includes('--check')) {
    if(read(file)!==data) throw Error(file+' is stale. Run node tools/search.cjs');
    return;
  }
  const dest = path.join(dir,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,data);
}
function head(route, title, description, guide) {
  const fullTitle = title+' | '+brand.name;
  const json = {
    '@context':'https://schema.org',
    '@type': guide ? 'BlogPosting' : route==='blog/' ? 'Blog' : 'WebPage',
    url:url(route), name:fullTitle, description, inLanguage:'en',
    ...(guide ? {headline:guide.question,author:{'@type':'Organization',name:brand.name},
      datePublished:guide.date,mainEntityOfPage:url(route)} : {})
  };
  return `
  <title>${escape(fullTitle)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${escape(url(route))}">
  <meta property="og:type" content="${guide?'article':'website'}">
  <meta property="og:site_name" content="${name}">
  <meta property="og:url" content="${escape(url(route))}">
  <meta property="og:title" content="${escape(fullTitle)}">
  <meta property="og:description" content="${escape(description)}">
  <script type="application/ld+json">${JSON.stringify(json).replaceAll('<','\\u003c')}</script>
  `;
}
const links=guides.map(g=>`<li><a href="blog/${g.slug}/">${escape(g.question)}</a></li>`).join('\n');
const intro=`
    <div class="wrap guide">
      <b class="kicker">${name} · Marketplace demo</b>
      <h1>Give customers a reason to share.</h1>
      <p class="answer">After checkout, buyers can earn an optional upgrade by referring friends who confirm their email. In the default demo, five verified signups unlock half off and ten make it free.</p>
      <p>All products, votes and transactions are fictional. Enable JavaScript to try checkout, seller reports and two-tier affiliate tracking, or read the <a href="blog/">blog</a> without scripts.</p>
      <p><a href="${featurePath}">How the Viral Upsell works</a></p>
      <ul>${links}</ul>
    </div>
    `;
// Preserve the app shell, including independent scripts added by other features.
let page=read('index.html');
for (const [id,html] of Object.entries({
  head:head('','Viral Upsell & affiliate checkout demo','Test a software marketplace with verified referral rewards and two-tier affiliate tracking. Fictional listings, no real payments or emails.'),
  intro
})) {
  const start='<!-- public:'+id+' -->', end='<!-- /public:'+id+' -->';
  const i=page.indexOf(start), j=page.indexOf(end);
  if(i<0||j<i) throw Error('Missing '+id+' markers');
  page=page.slice(0,i+start.length)+html+page.slice(j);
}
write('index.html',page);

function blog(guide) {
  const root=guide?'../../':'../';
  const route=guide?'blog/'+guide.slug+'/':'blog/';
  const title=guide?.question||'Checkout and growth blog';
  const desc=guide?.description||'Practical guides for independent software sellers: design email referral rewards and plan affiliate commissions around refunds.';
  const content=guide?`
  <article>
    <a href="../">← Blog</a>
    <h1>${escape(guide.question)}</h1>
    <p class="answer">${escape(guide.answer)}</p>
    <div class="byline">By ${name} · <time datetime="${guide.date}">${new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(new Date(guide.date))}</time> · ${guide.topic}</div>
    <figure>
      <div class="kicker">Worked example</div>
      <div class="flow">${guide.steps.map(([n,label])=>`<div><b>${n}</b>${label}</div>`).join('')}</div>
      <figcaption>${escape(guide.caption)}</figcaption>
    </figure>
    ${guide.copy.trim()}
    <aside><div class="kicker">Try it in the sandbox</div>
      <p>${escape(guide.demo)}</p>
      <a href="${root}#/${guide.route}" class="btn primary">${guide.cta} →</a>
    </aside>
    <div class="sources">Related reading: ${guides.filter(g=>g!==guide).map(g=>`<a href="../${g.slug}/">${escape(g.question)}</a>`).join(' · ')} · <a href="${root}${featurePath}">How the Viral Upsell works</a></div>
  </article>`:`
  <div class="kicker">Blog · Seller field guides</div>
  <h1>What happens after checkout?</h1>
  <p class="answer">One buyer shares a link. One partner brings in a sale. Here’s how to decide what each deserves.</p>
  <p><a href="${root}${featurePath}">How the Viral Upsell works</a></p>
  ${guides.map((g,i)=>`<a href="${g.slug}/" class="guideCard">
    <div class="kicker">0${i+1} / ${g.topic}</div>
    <h2>${escape(g.question)}</h2>
    <p>${escape(g.description)}</p>
    <b>Read the guide →</b>
  </a>`).join('\n')}`;
  editorial(route, root, title, desc, content, guide);
}
function editorial(route, root, title, desc, content, guide) {
  write(route+'index.html',`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="referrer" content="no-referrer">
${head(route,title,desc,guide).trimEnd()}
  <link rel="stylesheet" href="${root}style.css">
  <style>:root{--accent:${/^#[a-f0-9]{6}$/i.test(brand.accent)?brand.accent:'#d54224'}}</style>
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header id="nav">
    <div class="wrap bar"><a class="logo" href="${root}">${name}</a>
      <nav><a href="${root}">Discover</a><a href="${root}#/seller">Seller lab</a>
        <a href="${root}#/partners">Affiliates</a><a href="${root}#/orders">Orders</a>
        <a href="${root}blog/"${route.startsWith('blog/')?' class="active"':''}>Blog</a></nav>
    </div>
  </header>
  <main id="content" tabindex="-1"><div class="wrap"><div class="guide${route===featurePath?' featureGuide':''}">${content}
  </div></div></main>
  <footer class="wrap foot"><span>© ${name}</span><a href="${root}">Back to the marketplace demo →</a></footer>
</body>
</html>
`);
}
editorial(featurePath, '../', feature.title, feature.description, feature.content);
blog();
guides.forEach(blog);
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(p=>`  <url><loc>${escape(url(p))}</loc></url>`).join('\n')}
</urlset>
`);
console.log('Public pages:',paths.map(url));
