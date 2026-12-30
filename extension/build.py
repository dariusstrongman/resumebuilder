"""Builds the extension. The name lives in brand.json and nowhere else.

  py extension/build.py              writes extension-build/unpacked (load this in Chrome), extension-build/store (texts to paste)
                                     and extension-build/NAME-extension-VERSION.zip
  py extension/build.py --quiet      the same, one line
  py extension/build.py --privacy FILE   also puts the privacy text into that page, between its <!--extension:start--> and <!--extension:end--> marks
  py extension/build.py --page-check     also writes extension-build/page-check.js, a check to paste in a real job page (needs npx)
  py extension/build.py --apply          builds extension-build/unpacked-apply only: the same extension plus filling in applications (src-apply)
  py extension/build.py --apply --permissions   the same, and writes extension/PERMISSIONS.md: every permission with its reason
  py extension/build.py --apply --tests  every system switched on, for the tests only: extension-build/unpacked-apply-tests
  EXT_BRAND=other.json EXT_OUT=folder  build another name without touching this one

Files in src/ and store/ hold {{NAME}}, {{STORE_NAME}}, {{SITE}}, {{PRICE}}, {{MARK}} and {{LOGO}}. The build fills them in, checks the
store's length limits, checks the files against a fixed list, and refuses code the store does not allow.
"""
import json, os, re, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get('EXT_OUT') or os.path.join(HERE, '..', 'extension-build')
quiet = '--quiet' in sys.argv
brand = json.load(open(os.environ.get('EXT_BRAND') or os.path.join(HERE, 'brand.json'), encoding='utf-8'))
mark = brand['mark']
MARK = (f'<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="{mark["tile"]}"/><g transform="translate(4.17 5.23) scale(.2112)">'
        f'<path d="{mark["letter"]}" fill="#fff"/><path d="{mark["check"]}" fill="none" stroke="{mark["tile"]}" stroke-width="22"/>'
        f'<path d="{mark["check"]}" fill="none" stroke="{mark["accent"]}" stroke-width="12"/></g></svg>')
esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')
own_logo = brand['name'] == brand['site']   # the site's drawn logo spells the site's name; any other name is set in type beside the mark
LOGO = (f'<img class="light" src="logo-light.svg" alt="{esc(brand["name"])}" width="112" height="22">\n  <img class="dark" src="logo-dark.svg" alt="{esc(brand["name"])}" width="112" height="22">'
        if own_logo else f'{MARK}<b class="word">{esc(brand["name"])}</b>')
VALUES = {'NAME': brand['name'], 'STORE_NAME': f"{brand['name']}: {brand['tagline']}", 'SITE': brand['site'], 'PRICE': brand['price'], 'MARK': MARK, 'LOGO': LOGO}


def fill(text, name):
    raw = {'MARK', 'LOGO'}
    def one(m):
        value = VALUES[m[1]]
        if m[1] in raw: return value
        if name.endswith('.html'): return esc(value)
        if name.endswith(('.js', '.json')): return json.dumps(value, ensure_ascii=False)[1:-1].replace("'", "\\u0027").replace('`', '\\u0060').replace('<', '\\u003c')
        return value
    out = re.sub(r'\{\{([A-Z_]+)\}\}', one, text)
    if '{{' in out: sys.exit(f'Not built. {name} has an unknown {{{{word}}}}')
    return out


WANT = sorted("""manifest.json worker.js
fonts/Figtree-OFL.txt fonts/Newsreader-OFL.txt fonts/figtree.woff2 fonts/newsreader.woff2
icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png
page/button.js page/read-now.js page/reader.js page/tailor.js
popup/logo-dark.svg popup/logo-light.svg popup/popup.css popup/popup.html popup/popup.js
shared/posting.js shared/sites.js shared/trim.js""".split())
src = os.path.join(HERE, 'src')
APPLY = '--apply' in sys.argv
TESTS = '--tests' in sys.argv   # never the build a person gets: it goes to a folder of its own
APPLY_FILES = 'apply/ask.css apply/ask.html apply/ask.js apply/fill.js apply/panel.js apply/person.js apply/sites.js apply/worker.js apply/lineup.js apply/lineup-page.js apply/start.html apply/start.js apply/auto-prep.js apply/auto-read.js apply/answers.js apply/auto.css apply/auto.html apply/auto.js apply/auto-page.js apply/auto-submit.js apply/auto-worker.js apply/daily.js apply/today.html apply/today.js apply/gate.js apply/proof.js apply/work-wordings.js'.split()
APPLY_FILES += ['apply/bridge.js', 'apply/rules.js', 'apply/packet.js', 'apply/more.js', 'apply/questions-data.js', 'apply/questions.js']
# One file per application system, each behind its own switch in src-apply/switches.json. A system that is off is not in the build at all, and Chrome is never asked for its sites
SYSTEMS, SWITCHES = [], {}
if APPLY:
    SYSTEMS = [f[:-3] for f in sorted(os.listdir(src + '-apply/apply/sites')) if f.endswith('.js')]
    SWITCHES = json.load(open(src + '-apply/switches.json', encoding='utf-8'))
    if sorted(SWITCHES) != SYSTEMS or any(set(s) != {'submit', 'autopilot', 'why'} or type(s['submit']) != bool or type(s['autopilot']) != bool or not s['why'] for s in SWITCHES.values()):
        sys.exit('Not built. switches.json needs "submit", "autopilot" and "why" for exactly these systems: ' + ', '.join(SYSTEMS))
    if TESTS: SWITCHES = {name: {'submit': True, 'autopilot': True} for name in SYSTEMS}
    if any(s['autopilot'] and not s['submit'] for s in SWITCHES.values()): sys.exit('Not built. Autopilot is on for a system that is off')
ALL_SITES = [f'apply/sites/{name}.js' for name in SYSTEMS]
APPLY_FILES += [f'apply/sites/{name}.js' for name in SYSTEMS if SWITCHES[name]['submit']]
have = sorted(os.path.relpath(os.path.join(d, f), src).replace(os.sep, '/') for d, _, fs in os.walk(src) for f in fs)
if have != WANT:
    sys.exit(f'Not built. Extra files: {sorted(set(have) - set(WANT))}. Missing files: {sorted(set(WANT) - set(have))}')
want = [n for n in WANT if own_logo or not n.startswith('popup/logo-')]
files = {}
if APPLY:
    have = sorted(os.path.relpath(os.path.join(d, f), src + '-apply').replace(os.sep, '/') for d, _, fs in os.walk(src + '-apply') for f in fs)
    if have != sorted({*APPLY_FILES, *ALL_SITES, 'manifest-add.json', 'switches.json'}): sys.exit(f'Not built. src-apply holds {have}')
    want = sorted(want + APPLY_FILES)
for name in want:
    data = open(os.path.join(src + '-apply' if name.startswith('apply/') else src, name), 'rb').read()
    if name.endswith(('.js', '.html', '.css', '.json')):
        text = data.decode('utf-8').replace('\r\n', '\n')
        left = re.findall(r'(?i)(?<!www\.)atshack(?!\.com|:tailor:)', text)
        if left: sys.exit(f'Not built. {name} spells the name itself. Use {{{{NAME}}}} or {{{{SITE}}}}.')
        text = fill(text, name)
        if name.startswith('apply/'): text = text.replace('src="logo-', 'src="../popup/logo-')
        for bad in (r'\beval\(', r'new Function', r'\bfetch\(', r'XMLHttpRequest', r'sendBeacon', r'WebSocket', r'<script[^>]+src="http', r'import\(', r'console\.log', '\u2014'):
            if re.search(bad, text): sys.exit(f'Not built. {name} contains {bad}')
        # the two marked lines of touch() in fill.js are the only place for a key
        plain = '\n'.join(l for l in text.split('\n') if 'KEYS-LINE' not in l) if name == 'apply/fill.js' and text.count('KEYS-LINE') == 2 else text
        # auto-submit.js is the only file that may press a button, and only Autopilot and the line-up load it
        if name.startswith('apply/') and name != 'apply/auto-submit.js' and re.search(r'\.submit\(|requestSubmit|\.click\(|KeyboardEvent|[\'"]Enter[\'"]', plain):
            sys.exit(f'Not built. {name} has a way to send a form or press a key')
        data = text.encode('utf-8')
    files[name] = data
if APPLY:
    add = json.load(open(os.path.join(src + '-apply', 'manifest-add.json'), encoding='utf-8'))
    whole = json.loads(files['manifest.json'])
    systems, reasons = [n for n in APPLY_FILES if n.startswith('apply/sites/')], {}
    for name in systems:
        text = files[name].decode('utf-8')
        origins = re.search(r"^  origins: \[(.+?)\],$", text, re.M)
        if not origins or f"id: '{name[12:-3]}'" not in text: sys.exit(f'Not built. {name} needs its own id and one line "  origins: [...],"')
        for origin in re.findall(r"'([^']+)'", origins[1]):
            if not re.fullmatch(r'https://(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+/\*', origin): sys.exit(f'Not built. {name} asks for {origin}')
            if origin not in whole['optional_host_permissions']: whole['optional_host_permissions'].append(origin)
            reasons[origin] = re.search(r"\bname: '([^']+)'", text)[1]
        if SWITCHES[name[12:-3]]['autopilot'] and not TESTS and re.search(r'\bautopilot: false', text): sys.exit(f'Not built. The switch of {name} says Autopilot, the file says autopilot: false')
    files['apply/sites/index.js'] = ''.join(f"import './{n[12:]}';\n" for n in systems).encode('utf-8')
    files['apply/switches.js'] = ('globalThis.applySwitches = ' + json.dumps({n[12:-3]: {'autopilot': SWITCHES[n[12:-3]]['autopilot']} for n in systems}) + ';\n').encode('utf-8')
    files['apply/THIRD-PARTY.txt'] = open(os.path.join(HERE, 'THIRD-PARTY.md'), 'rb').read().replace(b'\r\n', b'\n')
    whole['externally_connectable'] = add['externally_connectable']
    whole['options_page'] = 'apply/start.html'   # right-click our icon, Options: fill in jobs from links
    whole['optional_permissions'] = add['optional_permissions']
    whole['key'] = json.load(open(os.path.join(HERE, 'apply-key.json'), encoding='utf-8'))['key']   # a fixed ID for the test build
    whole['version'] = '2.1.0'
    files['manifest.json'] = json.dumps(whole, indent=2, ensure_ascii=False).encode('utf-8')
    files['worker.js'] += b"\nimport './apply/worker.js';\n"
manifest = json.loads(files['manifest.json'])
for key, most in (('name', 75), ('short_name', 12), ('description', 132)):
    if len(manifest[key]) > most: sys.exit(f'Not built. {key} is {len(manifest[key])} characters, the most is {most}: {manifest[key]}')

unpacked = os.path.join(OUT, ('unpacked-apply-tests' if TESTS else 'unpacked-apply') if APPLY else 'unpacked')
# written in place: Chrome may have this very folder loaded, so it must never be gone, not even for a moment
for d, _, fs in os.walk(unpacked):
    for f in fs:
        if os.path.relpath(os.path.join(d, f), unpacked).replace(os.sep, '/') not in files: os.remove(os.path.join(d, f))
for name, data in files.items():
    path = os.path.join(unpacked, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path) or open(path, 'rb').read() != data: open(path, 'wb').write(data)
if APPLY:
    if '--permissions' in sys.argv and not TESTS:
        WHY = {'activeTab': 'Read the job posting in the tab where the person clicks our icon. Ends when they leave the page', 'scripting': 'Put our reader or the filled-in answers into a page the person allowed',
               'storage': "Keep the settings, the person's saved answers and the record of sent jobs on this computer", 'alarms': 'Delete resumes and postings from memory on time',
               'notifications': 'One message a day from Autopilot. Asked when the person presses "Tell me when it is done each day"', 'https://www.atshack.com/tailor/*': 'Put the posting into the box on our own Tailor page'}
        rows = [(p, 'on install', WHY[p]) for p in manifest['permissions'] + manifest['host_permissions']] + [(p, 'when used', WHY[p]) for p in manifest['optional_permissions']]
        rows += [(o, 'when used', f'Open and fill in an application on {reasons[o]}. Asked in our own window when the person starts a job there for the first time, for that one address only' if o in reasons else
                  'Show the Tailor button on this job board. Asked when the person switches it on') for o in manifest['optional_host_permissions']]
        text = '# What the extension may ask Chrome for, and why\n\nWritten by `py extension/build.py --apply --permissions`. Systems that are switched off in `src-apply/switches.json` are not in the list and are never asked for.\n\n| Permission | When Chrome asks | Reason |\n|---|---|---|\n' + ''.join(f'| `{p}` | {when} | {why} |\n' for p, when, why in rows)
        text += '\nPages that may talk to the extension: ' + ', '.join(f'`{m}`' for m in manifest['externally_connectable']['matches']) + ' (the job list hands over a job). It checks the sender again.\n'
        open(os.path.join(HERE, 'PERMISSIONS.md'), 'w', encoding='utf-8', newline='\n').write(text)
    print(f'{manifest["name"]} {manifest["version"]} with filling in: {len(files)} files: {os.path.normpath(unpacked)}')
    sys.exit()
texts = os.path.join(OUT, 'store')
os.makedirs(texts, exist_ok=True)
for name in ('LISTING.md', 'PRIVACY-ANSWERS.md', 'OWNER-STEPS.md', 'privacy-page.html'):
    text = fill(open(os.path.join(HERE, 'store', name), encoding='utf-8').read().replace('{{ZIP}}', '%ZIP%'), name)
    slug = re.sub(r'[^a-z0-9]+', '-', brand['name'].lower()).strip('-')
    open(os.path.join(texts, name), 'w', encoding='utf-8', newline='\n').write(text.replace('%ZIP%', f'{slug}-extension-{manifest["version"]}.zip'))
if '--privacy' in sys.argv:
    page = sys.argv[sys.argv.index('--privacy') + 1]
    old = open(page, encoding='utf-8', newline='').read()
    text = open(os.path.join(texts, 'privacy-page.html'), encoding='utf-8').read()
    new, times = re.subn(r'(<!--extension:start-->).*?(<!--extension:end-->)', lambda m: m[1] + chr(10) + text + m[2], old, flags=re.S)
    if times != 1: sys.exit(f'{page} needs the two extension marks exactly once')
    open(page, 'w', encoding='utf-8', newline='').write(new)
if '--page-check' in sys.argv:
    import shutil, subprocess
    parts = [files['page/reader.js'].decode('utf-8'), files['shared/trim.js'].decode('utf-8').replace('export function', 'function'), open(os.path.join(HERE, 'tests', 'page-check.js'), encoding='utf-8').read()]
    small = subprocess.run([shutil.which('npx'), '--yes', 'esbuild@0.25.0', '--minify', '--charset=utf8', '--format=iife'], input='\n'.join(parts), capture_output=True, text=True, encoding='utf-8')
    if small.returncode or 'jobCheck' not in small.stdout: sys.exit('Page check not built. ' + small.stderr[-300:])
    open(os.path.join(OUT, 'page-check.js'), 'w', encoding='utf-8', newline='\n').write(small.stdout)
out = os.path.join(OUT, f'{slug}-extension-{manifest["version"]}.zip')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for name in want:
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16
        z.writestr(info, files[name])
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None and sorted(z.namelist()) == want
    if not quiet:
        for i in z.infolist(): print(f'{i.file_size:>8}  {i.filename}')
print(f'{manifest["name"]} {manifest["version"]}: {len(want)} files, {os.path.getsize(out) // 1024} KB: {os.path.normpath(out)}')
