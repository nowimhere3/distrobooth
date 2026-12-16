"""Build a portable offline HTML copy with inline CSS and JS; no installed packages."""
import pathlib, sys, re
from urllib.parse import urljoin, urlsplit
base = pathlib.Path(__file__).resolve().parents[1] / 'site'
page = (base / 'index.html').read_text(encoding='utf8')
# Keep guide reading and return-to-demo links local in the single HTML download.
# Hosted pages keep clean directory URLs and do not contain any of this markup.
templates = []
for file in [*sorted((base / 'blog').rglob('index.html')), base / 'viral-upsell/index.html']:
    route = file.parent.relative_to(base).as_posix() + '/'
    key = file.parent.name if route != 'blog/' else 'index'
    if route == 'viral-upsell/':
        key = 'feature-page'
    article = file.read_text(encoding='utf8')
    title = article.split('<title>', 1)[1].split('</title>', 1)[0]
    body = article.split('<main id="content" tabindex="-1"><div class="wrap">', 1)[1].split('</div></main>', 1)[0]
    def convert(match):
        target = urlsplit(urljoin('/'+route, match[1]))
        if target.scheme or target.netloc:
            return match[0]
        if route == 'viral-upsell/' and match[1].startswith('#'):
            return 'href="#/viral-upsell/' + target.fragment + '"'
        dest = target.fragment.lstrip('/') or target.path.strip('/')
        return 'href="#/' + dest + '"'
    body = re.sub(r'href="([^"]+)"', convert, body)
    templates.append(f'<template id="guide-{key}" data-title="{title}">{body}</template>')
page = page.replace('</main>', '</main>\n' + '\n'.join(templates), 1)
for filename in ['style.css','config.js','engine.js','app.js']:
    css = filename.endswith('css')
    marker = f'<link rel="stylesheet" href="{filename}">' if css else f'<script src="{filename}"></script>'
    content = (base / filename).read_text(encoding='utf8')
    assert marker in page
    tag = 'style' if css else 'script'
    assert '</'+tag not in content.lower()
    page = page.replace(marker, '<'+tag+'>\n'+content+'\n</'+tag+'>')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'preview.html')
out.write_text(page, encoding='utf8')
print(out, out.stat().st_size)
