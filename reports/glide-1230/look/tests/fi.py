from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(900)
    T=lambda s:g.inner_text(s).replace('\n',' | '); n=lambda:(g.wait_for_timeout(500),T('#fn'))[1]; val=lambda i,v:g.evaluate("([i,v])=>{const r=document.querySelector(i);r.value=v;r.dispatchEvent(new Event('input',{bubbles:true}))}",[i,v])
    g.screenshot(path=f'dash/V{w}jobs.png'); print('head',T('#jobs .head'),'over',g.evaluate("document.documentElement.scrollWidth-innerWidth"))
    g.click('#jobs .head .btn'); g.wait_for_timeout(500); print('open',n()); g.click('[data-add="Assistant manager"]'); g.click('[data-add="Shift lead"]'); print('3 jobs',n())
    g.fill('#fyn','24'); print('pay',n(),g.input_value('#fyn')); g.click('[data-g=unit] [data-c=year]'); print('year',g.input_value('#fyn'),n()); g.click('[data-g=unit] [data-c=hour]'); g.fill('#fmn','50'); print('50mi',n()); g.wait_for_timeout(300); g.screenshot(path=f'dash/V{w}a.png')
    g.click('#np'); print('no unlisted',n(),'|',T('.tip9')); g.click('[data-loose]'); print('loosened',n())
    g.click('#mr'); g.click('[data-c="Full-time"]'); g.click('[data-c="Last 7 days"]'); g.fill('#fh','commission'); g.press('#fh','Enter'); print('more',n(),T('#mr')); g.screenshot(path=f'dash/V{w}b.png')
    g.fill('#ft','cashier'); g.press('#ft','Enter'); print('typed',n(),g.locator('[data-rm]').count()); print('dialog over',g.evaluate("(()=>{const e=document.querySelector('#ff');return e.scrollWidth-e.clientWidth})()"))
    g.click('#fg'); g.wait_for_timeout(800); print('after',T('#jobs .head')); g.click('[data-open9] >> visible=true >> nth=0'); g.wait_for_timeout(300); g.click('#fr'); print('reset',n()); 
    for t in g.locator('[data-rm]').all(): t.click()
    print('none',g.is_disabled('#fg'),T('.pr9s')); g.keyboard.press('Escape'); g.click('#me'); g.click('#menu [data-a=find]'); g.wait_for_timeout(600); g.screenshot(path=f'dash/V{w}set.png'); print('set',T('.sm9')[:120]); print(er); b.close()
