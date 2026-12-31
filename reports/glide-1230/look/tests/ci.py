from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600); g.click('#jobs .head .btn'); g.wait_for_timeout(300); T=lambda s:g.inner_text(s).replace('\n',' | '); r=lambda x:(g.click(f'[data-g=remote] [data-c={x}]'),g.wait_for_timeout(450))
    g.click('[data-add="Operations manager"]'); g.fill('#fp',''); g.wait_for_timeout(450); print('empty',T('#fn'),T('.nc9'),repr(g.input_value('#fp')),g.get_attribute('#fp','placeholder')); g.screenshot(path=f'dash/CI{w}e.png')
    r('only'); assert g.locator('#fp').count()==0; print('only remote',T('#fn'),T('.pr9s')); g.screenshot(path=f'dash/CI{w}r.png')
    r('no'); assert g.input_value('#fp')==''; print('near, no city',T('#fn'),T('.pr9s'),g.is_disabled('#fg')); r('also'); assert g.input_value('#fp')==''; assert 'your city' not in g.content().split('<script')[0]
    g.type('#fp','Plano, TX'); g.wait_for_timeout(450); print('typed',T('#fn'),g.is_visible('.nc9'),g.evaluate("document.activeElement.id")); r('only'); r('also'); assert g.input_value('#fp')=='Plano, TX'; g.fill('#fp',''); g.click('#fg'); g.wait_for_timeout(600); print('after',T('#jobs .head')); print(er); b.close()
