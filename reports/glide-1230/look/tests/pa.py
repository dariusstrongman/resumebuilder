from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(500); g.click('.tabs [data-t=apps]'); g.wait_for_timeout(9500); T=lambda s:g.inner_text(s).replace('\n',' | ')
    g.evaluate("window.F=[];let p=performance.now();const f=t=>{F.push(t-p);p=t;requestAnimationFrame(f)};requestAnimationFrame(f)")
    g.click('#c2 .app >> nth=0'); g.wait_for_timeout(300); g.click('.dr9[open] [data-mv="3"]'); g.evaluate("F=[]"); g.wait_for_timeout(880); g.screenshot(path=f'dash/PA{w}i.png'); print('on',g.locator('#boom').count(),T('#toast')); g.click('.tabs [data-t=jobs]'); g.wait_for_timeout(200); g.click('.tabs [data-t=apps]'); g.wait_for_timeout(1700); print('gone',g.locator('#boom').count(),'worst frame',g.evaluate("Math.round(Math.max(...F))"))
    assert T('#c3 .app >> nth=0 >> .ac9')=='Add the date'; g.click('#c3 .app >> nth=0'); g.fill('#dt0','2027-01-05T14:30'); g.click('[data-dt]'); g.wait_for_timeout(300); print('date',T('#c3 .app >> nth=0')); g.click('#c3 .app >> nth=0'); g.wait_for_timeout(300); g.click('.dr9[open] [data-of]'); g.wait_for_timeout(1050); g.screenshot(path=f'dash/PA{w}o.png'); print(T('#toast')); g.wait_for_timeout(2200); assert g.locator('#boom').count()==0
    g.click('#c2 .app >> nth=0'); g.wait_for_timeout(300); g.click('.dr9[open] [data-mv=no]'); g.wait_for_timeout(500); print('no',T('#toast'),g.locator('#boom').count()); assert g.locator('#boom').count()==0
    q=b.new_page(reduced_motion='reduce'); q.goto('http://127.0.0.1:4632/dashboard.html'); q.wait_for_timeout(500); q.evaluate("boom(document.body,1)"); print('less motion',q.locator('#boom').count()); print(er); b.close()
