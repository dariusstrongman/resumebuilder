from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1]); h={390:844,768:1024,1024:768,1440:900,1920:1080}[w]
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':h}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(1000)
    ov=lambda:g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"); g.screenshot(path=f'dash/L{w}jobs.png'); print('jobs',g.locator('.job').count(),'over',ov(),'page scroll',g.evaluate("document.documentElement.scrollHeight-innerHeight"))
    if w>900:
        g.keyboard.press('j'); g.keyboard.press('j'); print('keys',g.inner_text('#det h2 >> nth=0')); g.select_option('#so','m'); print('best',g.inner_text('.job >> nth=0').replace('\n',' '),'|',g.inner_text('#det h2 >> nth=0')); g.select_option('#so','n')
        print('ms per click',g.evaluate("(()=>{const r=[...document.querySelectorAll('.job')],t=performance.now();for(let i=0;i<20;i++){r[i].click();document.body.offsetHeight}return ((performance.now()-t)/20).toFixed(1)})()"))
        g.click('.job >> nth=0'); g.evaluate("document.querySelector('#det').scrollTop=300"); g.wait_for_timeout(200); g.screenshot(path=f'dash/L{w}sc.png'); print('apply still visible',g.locator('#ta').bounding_box()['y']<260)
    g.keyboard.press('Control+k'); g.wait_for_timeout(250); g.fill('.pal input','store'); g.wait_for_timeout(150); g.screenshot(path=f'dash/L{w}pal.png'); print('found',g.locator('.pl button').count()); g.fill('.pal input','api'); g.keyboard.press('Enter'); g.wait_for_timeout(500); print('api',g.is_visible('.loads'))
    for t in('auto','apps','res'): g.click(f'.tabs [data-t={t}]'); g.wait_for_timeout(500); g.screenshot(path=f'dash/L{w}{t}.png'); print(t,ov())
    g.click('.tabs [data-t=auto]'); g.wait_for_timeout(400); g.click('[data-v="1"]'); g.wait_for_timeout(400); print('toast',g.inner_text('#toast').replace('\n',' '),g.inner_text('#ak h2')); g.click('#toast button'); print('undo',g.inner_text('#ak h2')); print(er); b.close()
