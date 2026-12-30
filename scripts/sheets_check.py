"""sheets_check.py (12-29): on the sample resume pages both papers have one size (letter or taller), alone or side by side, and dates share one right edge.

  py scripts/sheets_check.py [--shots DIR]     1440, 1100 and 390
"""
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import functools,http.server,threading,sys
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory='.')); threading.Thread(target=sv.serve_forever,daemon=True).start(); B=f'http://127.0.0.1:{sv.server_port}'; bad=0
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else ''
if SHOTS: os.makedirs(SHOTS,exist_ok=True)
M="""()=>{const r=e=>{const b=e.getBoundingClientRect();return [b.left,b.top+scrollY,b.width,b.height].map(x=>Math.round(x*10)/10)};const a=document.querySelector('.s-before>.rz'),b=document.querySelector('.s-after>.rz');
const right=[...document.querySelectorAll('.s-after .rz-row>span,.s-after .rz-roles>b+span')].map(e=>{const g=document.createRange();g.selectNodeContents(e);return [e.textContent,Math.round(g.getBoundingClientRect().right*10)/10]});
return {a:r(a),b:r(b),next:Math.round((document.querySelector('.sheets').getBoundingClientRect().bottom+scrollY)*10)/10,over:[a,b].map(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1),right,vis:[a,b].map(e=>getComputedStyle(e).visibility),sw:document.documentElement.scrollWidth}}"""
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'FAIL',n,x if not c else '')
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1440,1100,390):
        for f in('sample-resume','sample-resume-customer-service','sample-resume-inventory'):
            g=b.new_page(viewport={'width':w,'height':900}); g.goto(f'{B}/{f}.html'); g.wait_for_timeout(600); g.evaluate("document.querySelector('.ab').scrollIntoView()"); g.wait_for_timeout(1200)
            m=g.evaluate(M); t=f'{w} {f}'; print(t,m['a'],m['b'])
            ok(t+' same size',abs(m['a'][2]-m['b'][2])<.6 and abs(m['a'][3]-m['b'][3])<.6,(m['a'],m['b'])); ok(t+' letter or taller',m['a'][3]>=m['a'][2]*11/8.5-1); ok(t+' text inside',not any(m['over']),m['over']); ok(t+' no side scroll',m['sw']<=w,m['sw'])
            if w>1000: ok(t+' tops level',m['a'][1]==m['b'][1])
            ok(t+' dates on one right edge',max(x[1] for x in m['right'])-min(x[1] for x in m['right'])<1,m['right'])
            SHOTS and g.screenshot(path=f'{SHOTS}/{f}_{w}_both.png',full_page=True); g.evaluate("document.querySelector('.ab').scrollIntoView()"); y=g.evaluate('scrollY'); tops=[]
            for v,i in(('before','a'),('after','b')):
                y=g.evaluate('scrollY'); g.evaluate("v=>document.querySelector('.ab [data-v='+v+']').click()",v); g.wait_for_timeout(200); n=g.evaluate(M); ok(f'{t} {v}: same paper, page still',abs(n[i][2]-m[i][2])<.6 and abs(n[i][3]-m[i][3])<.6 and n['vis'][0 if i=='a' else 1]=='visible' and n['vis'][1 if i=='a' else 0]=='hidden' and g.evaluate('scrollY')==y and (w<1000 or n['next']==m['next']),(n[i],m[i],n['next'],m['next'])); tops.append(n['next'])
                SHOTS and g.locator('.sheets').screenshot(path=f'{SHOTS}/{f}_{w}_{v}.png')
            ok(t+' before to after moves nothing',tops[0]==tops[1],tops); g.close()
    b.close()
print('BAD',bad); sys.exit(bool(bad))
