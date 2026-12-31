# switching plan, what is left, or tailoring never moves the job page
from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600)
    if w<900: g.click('#list .job >> nth=0'); g.wait_for_timeout(500)
    M="(()=>{const d=document.querySelector('#det').getBoundingClientRect(),o={};for(const [k,q] of [['strip','.up.nt'],['side','.opt'],['switch','#sw'],['facts','#det .fx,#det .facts,#det dl'],['more','#mb'],['title','#det h2'],['button','#ta']]){const e=document.querySelector(q);if(e){const r=e.getBoundingClientRect();o[k]=[r.left-d.left,r.top-d.top,r.width,r.height].map(Math.round)}}return o})()"
    seen={}; bad=0
    for name,sel in [('46','[data-p=pro]'),('3','[data-left="3"]'),('0','[data-left="0"]'),('pack','[data-p=pack]'),('free','[data-p=free]'),('46+pack','#pk9'),('0+pack','[data-left="0"]')]:
        g.click(sel); g.wait_for_timeout(350); a=g.evaluate(M); on0=g.get_attribute('#sw','aria-checked'); print(name,g.inner_text('#pp').replace('\n',' '),'|',g.inner_text('.opt').replace('\n',' '),'|',g.inner_text('#ta'),'|',g.get_attribute('#sw','aria-checked')); g.click('#sw'); g.wait_for_timeout(350); z=g.evaluate(M); g.click('#sw'); g.wait_for_timeout(250)
        assert name!='0' or on0=='false', 'tailoring on by itself at $1'
        seen[name]=a
        for k in a:
            if a[k]!=z.get(k): bad+=1; print('switch moves',name,k,a[k],z.get(k))
            if a[k]!=seen['46'].get(k): bad+=1; print('differs from 46:',name,k,seen['46'].get(k),a[k])
    g.click('#me'); print('menu',g.inner_text('#menu .s').replace('\n',' / ')); g.keyboard.press('Escape'); g.mouse.click(5,500); g.click('#pp'); g.wait_for_timeout(500); print(g.inner_text('.ph').replace('\n',' ')[:260]); g.screenshot(path=f'dash/BO{w}.png'); g.click('[data-p=pro]'); g.wait_for_timeout(300); print(g.inner_text('.ph').replace('\n',' ')[:230])
    print(list(seen['46'])); print('moved',bad,er); b.close()
