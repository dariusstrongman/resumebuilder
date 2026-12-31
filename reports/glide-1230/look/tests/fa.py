from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600)
    T=lambda s:g.inner_text(s).replace('\n',' '); tab=lambda t:(g.click(f'.tabs [data-t={t}]'),g.wait_for_timeout(600))
    for k in ['free','pack']:
        g.click(f'[data-p={k}]'); g.wait_for_timeout(300); tab('apps'); g.screenshot(path=f'dash/FA{w}{k}.png',full_page=True); x=T('#apps'); print(k,'over',g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"),T('#apps .head .s')); assert 'Filling in' not in x and 'code' not in x and g.locator('#c0 .app').count()==2
    g.click('[data-ap="1"] >> nth=0'); g.wait_for_timeout(500); print('yes ->',T('#toast'),g.locator('#c0 .app').count(),T('#c2 .app >> nth=0')); g.click('#toast button'); g.wait_for_timeout(500); assert g.locator('#c0 .app').count()==2
    g.click('[data-ap="1"] >> nth=0'); g.wait_for_timeout(500); g.click('[data-ap="0"]'); g.wait_for_timeout(500); assert T('#svb .n')=='4'; print('none left:',T('#apps .head .s')); g.screenshot(path=f'dash/FA{w}none.png')
    g.click('#c2 .app >> nth=0'); g.wait_for_timeout(300); print(T('.dr9[open]')[:400]); assert 'We filled' not in T('.dr9[open]'); g.screenshot(path=f'dash/FA{w}open.png'); g.click('.dr9[open] [data-x]')
    g.click('#apps .head .btn'); g.fill('[name=j]','Night Manager'); g.fill('[name=c]','Hollis Market'); g.screenshot(path=f'dash/FA{w}add.png'); g.click('.ad9 .btn.go'); g.wait_for_timeout(500); print('added',T('#c2 .app >> nth=0'))
    g.click('[data-p=pro]'); g.wait_for_timeout(500); print('pro',T('#apps .head .s'),g.locator('#c0 .app').count(),g.locator('#c1 .app').count(),g.is_visible('.pr9b')); g.click('[data-p=free]'); g.wait_for_timeout(300)
    tab('jobs')
    if w>900: g.click('#list .job >> nth=6'); g.wait_for_timeout(300); g.click('#ap' if g.locator('#ap').count() else '#ta'); g.wait_for_timeout(300); print(T('#toast')); tab('apps'); print('asks',T('#c0'))
    print(er); b.close()
