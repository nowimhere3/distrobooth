"""Build a portable offline HTML copy with inline CSS and JS; no installed packages."""
import pathlib, sys
base = pathlib.Path(__file__).resolve().parents[1] / 'site'
page = (base / 'index.html').read_text(encoding='utf8')
for filename in ['style.css','config.js','engine.js','catalog.js','app.js']:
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
