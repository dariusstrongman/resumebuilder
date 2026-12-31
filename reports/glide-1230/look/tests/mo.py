# profile menu / panel / dropdown stay open and on top while cards move by themselves
from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
REC="""()=>{window.R=[];let p=performance.now();const m=document.querySelector('#menu'),f=t=>{const o=m.hidden?null:m.getBoundingClientRect(),top=o?m.contains(document.elementFromPoint(o.left+o.width/2,o.top+o.height/2)):null;const d=document.querySelector('dialog[open]');let dt=null;if(d){const q=(d.querySelector('.bd9')||d).getBoundingClientRect();dt=d.contains(document.elementFromPoint(q.left+q.width/2,q.top+60))}R.push({dt:t-p,top,dg:dt,n:document.querySelector('#c2').children.length,mv:[...document.querySelectorAll('.app')].filter(e=>e.getAnimations().some(a=>!(a instanceof CSSAnimation))).length,sel:document.activeElement.id||document.activeElement.tagName,o:o?getComputedStyle(m).opacity:null});p=t;if(!window.STOP)requestAnimationFrame(f)};requestAnimationFrame(f)}"""
def look(name,R):
    mv=[r for r in R if r['mv']]; dt=sorted(r['dt'] for r in mv[1:]) or [0]
    bad=[r for r in R if r['top'] is False or r['dg'] is False or (r['o'] not in (None,'1'))]
    print(name,'frames',len(R),'moving',len(mv),'sent',R[0]['n'],'->',R[-1]['n'],'covered',len(bad),'frame ms mid',round(dt[len(dt)//2],1),'worst',round(dt[-1],1)); assert mv and not bad and R[-1]['n']>R[0]['n']
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]
    for what in ['menu','panel']:
        g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600); g.click('.tabs [data-t=apps]'); g.wait_for_timeout(500)
        if what=='menu': g.click('#me')
        else: g.click('#c2 .app >> nth=0')
        g.wait_for_timeout(500); g.evaluate(REC); g.wait_for_timeout(5500)
        for _ in range(8):
            if g.evaluate("R.some(r=>r.mv)"): break
            g.wait_for_timeout(250)
        g.wait_for_timeout(150); g.screenshot(path=f'dash/M{w}{what}.png'); g.wait_for_timeout(1900); look(what,g.evaluate("(STOP=1,R)"))
        assert g.is_visible('#menu' if what=='menu' else '.dr9[open]'); g.close()
    g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.goto('http://127.0.0.1:4632/dashboard.html'); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.wait_for_timeout(500); g.click('.tabs [data-t=apps]'); g.wait_for_timeout(400)
    # quick taps while things still move
    g.click('.pile'); g.wait_for_timeout(60); g.click('.less'); g.wait_for_timeout(60); g.click('.pile'); g.wait_for_timeout(700); print('left over',g.evaluate("[...document.querySelectorAll('.app')].filter(e=>e.style.zIndex||e.getAnimations().some(a=>!(a instanceof CSSAnimation))).length"))
    print(er); b.close()
