#!/usr/bin/env bash
# Makes the zip for the Chrome Web Store from extension/src and nothing else, then checks what is inside.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
python3 - <<'PY'
import json, os, re, sys, zipfile
src = 'src'
version = json.load(open(f'{src}/manifest.json'))['version']
want = sorted("""manifest.json worker.js
fonts/Figtree-OFL.txt fonts/Newsreader-OFL.txt fonts/figtree.woff2 fonts/newsreader.woff2
icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png
page/button.js page/read-now.js page/reader.js page/tailor.js
popup/logo-dark.svg popup/logo-light.svg popup/popup.css popup/popup.html popup/popup.js
shared/posting.js shared/sites.js""".split())
have = sorted(os.path.relpath(os.path.join(d, f), src) for d, _, fs in os.walk(src) for f in fs)
if have != want:
    sys.exit(f'Not built. Extra files: {sorted(set(have) - set(want))}. Missing files: {sorted(set(want) - set(have))}')
for name in want:
    if name.endswith(('.js', '.html', '.css')):
        text = open(f'{src}/{name}', encoding='utf-8').read()
        for bad in (r'\beval\(', r'new Function', r'\bfetch\(', r'XMLHttpRequest', r'sendBeacon', r'WebSocket', r'<script[^>]+src="http', r'import\(', r'console\.log', '\u2014'):
            if re.search(bad, text): sys.exit(f'Not built. {name} contains {bad}')
os.makedirs('../extension-build', exist_ok=True)
out = f'../extension-build/atshack-extension-{version}.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for name in want:
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16
        z.writestr(info, open(f'{src}/{name}', 'rb').read())
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None and sorted(z.namelist()) == want
    for i in z.infolist(): print(f'{i.file_size:>8}  {i.filename}')
print(f'\n{len(want)} files, {os.path.getsize(out) // 1024} KB: extension-build/{os.path.basename(out)}')
PY
