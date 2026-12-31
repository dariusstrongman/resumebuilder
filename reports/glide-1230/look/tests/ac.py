from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(1000)
    def shot(n): g.wait_for_timeout(2200); g.screenshot(path=f'dash/A{w}{n}.png',full_page=True); print(n,'over',g.evaluate("document.documentElement.scrollWidth-innerWidth"),'h',g.evaluate("document.documentElement.scrollHeight"))
    for q in('free','pack','pro'):
        g.click(f'[data-p={q}]'); g.click('#pp'); shot('plan'+q)
        if q!='pro':
            for n in(1,5,10,25,30,50): g.evaluate("n=>{const r=document.querySelector('#wr');r.value=n;r.dispatchEvent(new Event('input',{bubbles:true}))}",n); print('  ',q,n,g.inner_text('#cols').replace('\n',' '),'|',g.inner_text('#ws'),g.locator('#cols .low').count())
            g.click('[data-y="1"]'); print('  ',g.inner_text('.pro .usd'))
        g.click('#cd'); assert g.is_visible('.code')
    g.click('#me'); g.click('#menu [data-a=me]'); shot('me')
    g.click('#nx'); g.wait_for_timeout(500); g.click('.edit .chips button >> nth=0'); g.wait_for_timeout(200); print('left',g.inner_text('.ready h2')); g.click('#nx'); g.click('.edit .chips button >> nth=0'); print(g.inner_text('.ready h2'))
    g.click('[data-r="0.2"]>button'); g.fill('.edit input','(214) 555-0199'); print(g.inner_text('[data-r="0.2"]').replace('\n',' | ')); g.wait_for_timeout(200); g.screenshot(path=f'dash/A{w}edit.png')
    for a in('find','acc','api','data'): g.click(f'#anav [data-a={a}]'); shot(a)
    g.click('.tabs [data-t=jobs]'); g.wait_for_timeout(500); g.click('#jobs .head .btn'); g.wait_for_timeout(500); print('search',g.is_visible('#ff')); print(er); b.close()
