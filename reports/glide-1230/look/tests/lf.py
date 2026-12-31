from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600); T=lambda s:g.inner_text(s).replace('\n',' | ')
    if w<900: g.click('#list .job >> nth=0'); g.wait_for_timeout(400)
    for n in (3,0):
        g.click(f'[data-left="{n}"]'); g.wait_for_timeout(400); print(n,T('#pp'),'|',T('#ta'),'|',T('.opt')); g.screenshot(path=f'dash/LF{w}j{n}.png')
        if n==0:
            assert g.get_attribute('#sw','aria-checked')=='false' and T('#ta')=='Apply'; g.click('#sw'); g.wait_for_timeout(200); assert T('#ta')=='Tailor for $1 and apply'; g.screenshot(path=f'dash/LF{w}on.png'); g.click('#sw')
    g.click('#pp'); g.wait_for_timeout(500); print(T('.ph')); print('over',g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")); g.screenshot(path=f'dash/LF{w}p.png'); g.click('[data-p=pro]'); g.wait_for_timeout(300); print(T('#pp'),g.locator('.zp9').count()); print(er); b.close()
