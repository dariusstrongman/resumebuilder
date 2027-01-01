"""Real files in a real browser on every page that reads one: the words, the paste button, blocked hosts, repeat presses. No server is called.
  py scripts/file_reader_files.py FILES ; py scripts/file_reader_check.py FILES [--engine chromium|webkit] [--shots DIR]      exit 1 on any failure"""
import argparse, functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright
a = argparse.ArgumentParser(); a.add_argument('files'); a.add_argument('--engine', default='chromium'); a.add_argument('--shots', default=''); a.add_argument('--width', type=int, default=0); a.add_argument('--part', default='grader,repeat,other,missing'); a = a.parse_args()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_port}'
OUT, OWN = ('cdnjs.cloudflare.com', 'unpkg.com'), ('/assets/vendor/',)
SAYS = {'broken.pdf': 'would not open', 'broken.docx': 'would not open', 'picture.pdf': 'would not open', 'scan.pdf': 'no text', 'locked.pdf': 'has a password', 'old.doc': 'old Word file', 'big.pdf': 'over 5 MB', 'empty.pdf': 'is empty'}
GOOD = ('good.pdf', 'good.docx', 'spaced.pdf'); bad = []; n = 0
def ok(v, what):
    global n; n += 1
    if not v: bad.append(what); print('FAIL', what, flush=True)
GRADE = {'score': 71, 'grade': 'C', 'summary': 'Clear enough.', 'issues': ['Add a number; say how many.'], 'strengths': ['Dates are clear']}
REC = """()=>{const t0=performance.now();window.__f=[];(function f(){const e=document.getElementById('graderError'),b=document.getElementById('graderBtn'),v=e&&!e.hidden&&e.offsetParent;
 window.__f.push([Math.round(performance.now()-t0),document.documentElement.scrollHeight,v?e.textContent:'',v?Math.round(e.getBoundingClientRect().top+scrollY):-1,b.textContent.trim(),document.getElementById('graderInput').style.display,Math.round(scrollY)]);window.__r=requestAnimationFrame(f)})()}"""
with sync_playwright() as p:
    br = getattr(p, a.engine).launch()
    def page(url, width, block=(), answer=None, drop=False, once='', stall=''):
        c = br.new_context(viewport={'width': width, 'height': 900}); g = c.new_page(); g.set_default_timeout(9000); g.sent = []; g.errs = []; g.got = []; g.cut = 0
        def route(r):
            u = r.request.url
            if once and once in u and not g.cut: g.cut = 1; return r.abort()
            if stall and stall in u: return None   # never answered
            if any(b in u for b in block): return r.abort()
            if u.startswith(BASE) or u.startswith(('data:', 'blob:')) or any(h in u for h in OUT): g.got.append(u); return r.continue_()
            if r.request.method == 'POST' and '"grade"' in (r.request.post_data or ''):
                g.sent.append(r.request.post_data); return r.abort() if drop else r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, json=answer or GRADE)
            if '/webhook/health' in u: return r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, json={'ok': True, 'status': 'ok'})   # else the page rests its buttons
            if r.request.method == 'POST' and 'cs_test_made_up' in (r.request.post_data or ''): return r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, json={'status': 'need_resume', 'needs_resume': True, 'message': 'We got a job posting.'})
            if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
            return r.abort()
        g.route('**/*', route); g.on('pageerror', lambda e: g.errs.append(str(e)[:160]))
        g.goto(BASE + url, wait_until='load'); g.wait_for_timeout(300)
        g.evaluate("()=>{window.__ev=[];const o=window.gtag;window.gtag=function(k,n,x){if(k==='event')__ev.push([n,x]);return o&&o.apply(this,arguments)}}")
        return g
    def done(g, t):
        # supabase is refused here on purpose, so what its absence breaks is not ours
        ok(not [e for e in g.errs if 'supabase' not in e.lower() and not ('pdf.worker' in t and e == 'Load failed')], t + ' page errors: ' + str(g.errs)); g.context.close()
    def event(g, name, t, tool):
        ev = [e[1] for e in g.evaluate('__ev') if e[0] == 'file_read_failed']
        ok(len(ev) == 1 and ev[0]['tool'] == tool and ev[0]['reason'] and name.split('.')[0] not in json.dumps({k: v for k, v in ev[0].items() if k != 'reason'}) and set(ev[0]) <= {'reason', 'file_type', 'tool', 'page'}, t + ' analytics ' + str(ev))
    def shot(g, name):
        if a.shots: os.makedirs(a.shots, exist_ok=True); g.screenshot(path=f'{a.shots}/{a.engine}-{name}.png')
    def grader(url, width, f, says, block=()):
        t = f'{a.engine} {width} {url} {f} block={"+".join(block)}'; g = page(url, width, block)
        g.set_input_files('#graderFileInput', f'{a.files}/{f}')
        if says is None or f not in ('old.doc', 'big.pdf'): g.click('#graderBtn')
        try:
            if says is None:
                g.wait_for_selector('#graderResult:visible'); ok(len(g.sent) == 1 and 'forklifts' in g.sent[0] and '\\n' in g.sent[0], t + ' text sent')
            else:
                g.wait_for_selector('#graderError [class=fail__title]:visible', timeout=20000); w = g.inner_text('#graderError')
                ok(says in w and 'minute' not in w, t + ' words: ' + w[:120]); event(g, f, t, 'grader')
                if f == 'scan.pdf' or block: shot(g, f'{url.strip("/").split(".")[0]}-{width}-{f}-{len(block)}')
                g.click('#graderError >> text=Paste text instead'); ok(g.evaluate("document.activeElement.id==='graderResumeText'&&document.activeElement.offsetParent!==null&&!document.querySelector('#graderError .fail__title')"), t + ' paste opens with the cursor')
        except Exception as e: ok(False, t + ' ' + str(e)[:200].replace('\n', ' '))
        done(g, t)
    def other(kind, width, f, says, block=()):
        t = f'{a.engine} {width} {kind} {f} block={"+".join(block)}'
        url, inp, box, good, tool = {'tailor': ('/tailor/', '#generate input[type=file]', '#go-cv', None, 'tailor'), 'order': ('/success.html?session_id=cs_test_made_up', '#needResumeFile', '#needResumeText', '#needResumeStatus', 'order'), 'match': ('/keyword-extractor.html', '#jmFile', '#jmCv', '#jmFileSay', 'match')}[kind]
        g = page(url, width, block)
        try:
            if kind == 'order': g.wait_for_selector('#needResumeUpload:visible')
            g.locator(inp).first.set_input_files(f'{a.files}/{f}')
            if says is None:
                g.wait_for_function("s=>s==='tailor'?/forklifts/.test(document.querySelector('#generate').innerText):/forklifts/.test((document.querySelector(s)||{}).value)", arg='tailor' if kind == 'tailor' else box); ok(True, t)
            else:
                b = g.locator('button:visible', has_text='Paste text instead').first; b.wait_for(timeout=20000)
                w = b.evaluate("b=>(b.closest('.fail,.need,.need-resume__status,.jm-file')||b.parentElement).innerText"); ok(says in w and 'minute' not in w, t + ' words: ' + w[:140]); event(g, f, t, tool)
                if f == 'scan.pdf': shot(g, f'{kind}-{width}')
                b.click(); g.wait_for_timeout(150); ok(g.evaluate("s=>document.activeElement===document.querySelector(s)", box), t + ' paste box has the cursor')
        except Exception as e: ok(False, t + ' ' + str(e)[:200].replace('\n', ' ')); shot(g, 'x-' + kind + f)
        done(g, t)
    def repeat(url, width, drop):
        t = f'{a.engine} {width} {url} five presses {"no answer" if drop else "broken file"}'; g = page(url, width, drop=drop)
        g.set_input_files('#graderFileInput', f'{a.files}/' + ('good.pdf' if drop else 'broken.pdf')); g.click('#graderBtn'); g.wait_for_selector('#graderError .fail__title:visible'); g.wait_for_timeout(300)
        g.evaluate("document.getElementById('graderBtn').scrollIntoView({block:'center',behavior:'instant'})"); g.wait_for_timeout(400); b = g.locator('#graderBtn').bounding_box(); at = (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        g.evaluate(REC)
        try:
            for i in range(5):
                g.mouse.click(*at); g.wait_for_function("document.getElementById('graderBtn').disabled"); g.wait_for_function("!document.getElementById('graderBtn').disabled", timeout=5000); g.wait_for_timeout(60)
        except Exception as e: ok(False, f'{t} press {i + 1}: ' + str(e)[:40].replace('\n', ' ') + str(g.evaluate("()=>[...__f.slice(-1),document.getElementById('graderBtn').disabled,document.getElementById('graderResult').innerText.slice(0,60),__ev.length]")) + str(g.errs)); g.context.close(); return
        fr = g.evaluate('()=>{cancelAnimationFrame(__r);return __f}'); busy = []; start = None
        for x in fr:
            if 'Reading' in x[4] and start is None: start = x[0]
            if 'Reading' not in x[4] and start is not None: busy.append(x[0] - start); start = None
        seen = [len({x[k] for x in fr}) for k in (1, 2, 3, 5, 6)]
        ok(seen == [1] * 5 and len(busy) == 5 and min(busy) >= 500, f'{t}: frames {len(fr)} distinct height/words/top/form/scroll {seen} busy {busy}')
        print('REPEAT', t, 'frames', len(fr), 'distinct height/words/top/form/scroll', seen, 'busy ms', busy, flush=True); shot(g, f'repeat-{url.strip("/").split(".")[0]}-{width}-{drop}'); done(g, t)
    for w in ([a.width] if a.width else [1440, 390]):
        for u in ('/index.html', '/resume-grader.html', '/ats-resume-checker-no-sign-up.html'):
            if 'repeat' in a.part: repeat(u, w, False); repeat(u, w, True)
            if 'grader' not in a.part: continue
            for f in GOOD: grader(u, w, f, None)
            for f, s in SAYS.items(): grader(u, w, f, s)
            for f in ('good.pdf', 'good.docx'):
                grader(u, w, f, None, OUT); grader(u, w, f, None, OWN); grader(u, w, f, 'reader did not load', OUT + OWN)
            grader(u, w, 'good.pdf', None, ('/assets/vendor/pdfjs-3.11.174/pdf.worker',)); grader(u, w, 'good.pdf', 'reader did not load', ('pdf.worker',))
        for k in ('tailor', 'order', 'match'):
            if 'other' not in a.part: continue
            for f in GOOD: other(k, w, f, None)
            for f, s in SAYS.items(): other(k, w, f, s)
            other(k, w, 'good.pdf', None, OUT); other(k, w, 'good.docx', 'reader did not load', OUT + OWN)
    for w in ([a.width] if a.width else [1440, 390]):
        if 'missing' not in a.part: break
        # a page without file-reader.js (an older copy, or it did not arrive), and a worker that never answers
        for u in ('/index.html', '/resume-grader.html', '/ats-resume-checker-no-sign-up.html'):
            for how, kw in (('reader late', dict(once='/assets/file-reader.js')), ('worker silent', dict(stall='/assets/vendor/pdfjs-3.11.174/pdf.worker'))):
                t = f'{a.engine} {w} {u} {how}'; g = page(u, w, **kw); t0 = time.time()
                g.set_input_files('#graderFileInput', f'{a.files}/good.pdf'); g.click('#graderBtn')
                try: g.wait_for_selector('#graderResult:visible', timeout=25000); ok(len(g.sent) == 1 and 'forklifts' in g.sent[0], t); print('  ', t, round(time.time() - t0, 1), 's'); shot(g, f'result-{u.strip("/").split(".")[0]}-{w}')
                except Exception as e: ok(False, t + ' ' + str(e)[:120])
                done(g, t)
            t = f'{a.engine} {w} {u} reader never comes'; g = page(u, w, ('/assets/file-reader.js',)); g.set_input_files('#graderFileInput', f'{a.files}/good.pdf')
            for press in range(3):
                if press: g.click('#graderBtn'); g.wait_for_timeout(900)
                try: g.wait_for_selector('#graderError .fail__title:visible'); x = g.inner_text('.grader-shell')
                except Exception as e: x = str(e)[:120]
                ok('reader did not load' in x and 'Choose your resume file first' not in x, f'{t} press {press}: {x[:160]}')
            shot(g, f'missing-{u.strip("/").split(".")[0]}-{w}'); g.click('#graderError >> text=Paste text instead'); ok(g.evaluate("document.activeElement.id==='graderResumeText'"), t + ' paste opens'); done(g, t)
        # Tailor without file-reader.js: a file opens the paste box at once, with one sentence, and the rest of the page still works
        for f in ('good.pdf', 'good.docx'):
            t = f'{a.engine} {w} /tailor/ {f} reader never comes'; g = page('/tailor/', w, ('/assets/file-reader.js',)); g.locator('#generate input[type=file]').first.set_input_files(f'{a.files}/{f}')
            try:
                g.wait_for_selector('#go-cv:visible', timeout=9000); g.wait_for_timeout(300); x = ' '.join(g.inner_text('#generate').split()); ok('go through' not in x and x.count('We could not open your file. Paste your resume text here instead.') == 1, t + ' words: ' + x[:200])
                ok(g.evaluate("document.activeElement.id==='go-cv'") or w < 821, t + ' the cursor is in the box'); shot(g, f'missing-tailor-{w}-{f}'); event(g, f, t, 'tailor')
                g.fill('#go-cv', 'Alex Example\n' + 'Ran the forklifts and the weekly counts. ' * 5); g.click('[data-save-text]'); g.wait_for_timeout(300); ok(g.locator('[data-edit-text]').is_visible(), t + ' pasted text is taken')
            except Exception as e: ok(False, t + ' ' + str(e)[:200].replace('\n', ' ')); shot(g, 'x-missing-tailor')
            done(g, t)
        # mixed-up letters on the paid replacement form: words, and an empty box
        g = page('/success.html?session_id=cs_test_made_up', w); g.wait_for_selector('#needResumeUpload:visible'); g.set_input_files('#needResumeFile', f'{a.files}/jumbled.pdf'); g.wait_for_selector('.need-resume__paste')
        ok('mixed up' in g.inner_text('#needResumeStatus') and g.input_value('#needResumeText') == '', f'{a.engine} {w} jumbled on the order page'); done(g, 'jumbled')
    for msg in ('Grading failed. Try again in a moment.', 'Could not parse grader response'):
        g = page('/resume-grader.html', 1440, answer={'error': msg}); g.set_input_files('#graderFileInput', f'{a.files}/good.pdf'); g.click('#graderBtn'); g.wait_for_selector('#graderError .fail__title:visible'); x = g.inner_text('#graderError')
        ok('finish your grade' in x and 'Try again' in x and 'file' not in x, msg + ' -> ' + x[:120]); done(g, msg)
    br.close()
print(f'{a.engine}: {n - len(bad)} of {n} checks pass'); sys.exit(1 if bad else 0)
