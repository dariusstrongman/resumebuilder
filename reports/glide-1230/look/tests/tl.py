from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]
    for w,h in((1440,900),(1366,700),(390,844)):
        g=b.new_page(viewport={'width':w,'height':h}); g.set_default_timeout(6000); g.on('pageerror',lambda e:er.append(str(e)[:200])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(1000)
        for q in('pro','free'):
            g.click(f'[data-p={q}]')
            if w<900:
                if g.is_visible('#bk'): g.click('#bk'); g.wait_for_timeout(400)
                g.click('.job >> nth=0')
            g.wait_for_timeout(1300); g.screenshot(path=f'dash/x{w}{q}.png'); y=lambda c:g.evaluate(f"(()=>{{const r=document.querySelector('{c}').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]}})()"); print(w,q,'strip',y('.up.nt'),'facts',y('.facts'),'about',y('.ab'),g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"))
        t=g.inner_text('#ta'); g.click('#sw'); print(t,'->',g.inner_text('#ta')); g.click('#sw')
    print(er); b.close()
c=Image.new('RGB',(1330,1100),'#999')
for k,q in enumerate(('pro','free')): c.paste(Image.open(f'dash/x1440{q}.png').convert('RGB').resize((864,540)),(0,k*550)); c.paste(Image.open(f'dash/x390{q}.png').convert('RGB').resize((250,541)),(875,k*550))
c.crop((0,0,1130,1095)).save('dash/X.png')
