from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(500); T=lambda s:g.inner_text(s).replace('\n',' | '); W=lambda t=450:g.wait_for_timeout(t); shot=lambda n:g.locator('#ml9').screenshot(path=f'dash/ML{w}{n}.png'); tab=lambda t:(g.click(f'.tabs [data-t={t}]'),W())
    tab('auto'); print(T('#an9 .rp9')); g.locator('#an9').screenshot(path=f'dash/ML{w}an.png'); g.click('#an9 [data-m9]'); W(700); print('top',g.evaluate("Math.round(document.querySelector('#ml9').getBoundingClientRect().top)")); shot('pick')
    g.click('[data-ml=go]'); print(T('.er9')); g.check('#my9'); g.click('[data-ml=go]'); W(); g.fill('#c69','123 456'); assert g.input_value('#c69')=='123456'; shot('code'); g.click('[data-ml=conf]'); W(); print(T('#ml9')[:300]); shot('own'); print('row',T('[data-r="0.1"]'))
    tab('auto'); print('auto',T('.kf9')); assert g.locator('.rp9').count()==0; g.locator('#an9').screenshot(path=f'dash/ML{w}an2.png'); assert g.evaluate("[...document.querySelectorAll('.kf9 b')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display=='inline')")
    tab('apps'); g.click('#c0 .app:has-text("Shop Lead")'); W(300); print(T('.dr9[open]')[:330]); g.screenshot(path=f'dash/ML{w}uc.png'); g.click('[data-uc]'); W(600); print(T('#toast'))
    g.click('#me'); g.click('#menu [data-a=me]'); W(); g.click('[data-ml=swap]'); W(); g.fill('#gm9','not an email!'); g.click('[data-ml=go]'); print(T('.er9')); g.fill('#gm9','Your.Name@gmail.com'); print('sees',T('#tg9')); g.click('[data-ml=go]'); W(); shot('g1')
    for k in ('g2','g3','g4'): g.click(f'[data-ml={k}]'); W(); shot(k)
    g.click('[data-ml=test]'); W(300); shot('wait'); W(2400); print(T('#ml9')[:260]); shot('gm'); g.click('[data-ml=askoff]'); W(300); print(T('.of9')); g.click('[data-ml=off]'); W(); assert g.locator('[data-ml=own]').count(); g.click('[data-p=free]'); W(); print('free has card',g.locator('#ml9').count(),'over',g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")); print(er); b.close()
