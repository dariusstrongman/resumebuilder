from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={"width":390,'height':844}); g.on('pageerror',lambda e:er.append(str(e)[:200])); g.set_default_timeout(6000); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(1200); g.screenshot(path='dash/h0.png')
    g.click('.job >> nth=2'); g.wait_for_timeout(1000); g.screenshot(path='dash/h1.png'); g.click('#ta'); g.wait_for_timeout(1100); g.screenshot(path='dash/h2.png'); g.wait_for_timeout(2600); print(g.inner_text('#ta'),'|',g.inner_text('#say')); g.screenshot(path='dash/h3.png'); g.click('#ta'); g.wait_for_timeout(600); g.screenshot(path='dash/h4.png'); g.click('#send'); g.wait_for_timeout(6200); print(g.inner_text('#ta')); g.screenshot(path='dash/h5.png'); g.click('#bk'); g.wait_for_timeout(700); print('bar',g.is_visible('#bar'),er)
    g.set_viewport_size({'width':1440,'height':900}); g.wait_for_timeout(500); g.click('.job >> nth=0'); g.wait_for_timeout(600); print('desktop button',g.is_visible('.det .t #ta')); b.close()
c=Image.new('RGB',(1470,530),'#999')
for k in range(6): c.paste(Image.open(f'dash/h{k}.png').convert('RGB').resize((240,519)),(k*245,0))
c.save('dash/H.png')
