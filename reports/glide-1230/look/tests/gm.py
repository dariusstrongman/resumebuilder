from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(500)
    g.click('#me'); g.click('#menu [data-a=me]'); g.wait_for_timeout(500); g.click('[data-ml=gmail]'); g.wait_for_timeout(300)
    H=lambda:g.evaluate("Math.round(document.querySelector('#ml9').offsetHeight)"); h0=H(); print('empty',h0,g.inner_text('#gh9'))
    for v in ['some.one@gmail.co','some.one@gmail.com','someone','x.y@googlemail.com','a.person@aol.com','a@yahoo.com','a@mycompany.com','some.one@gmial.com']:
        g.fill('#gm9',v); g.wait_for_timeout(120); print(v,'|',g.inner_text('#tg9'),'|',g.inner_text('#gh9').replace('\n',' '),'|',H()-h0)
        if 'aol' in v: g.locator('#ml9').screenshot(path=f'dash/GM{w}.png')
    g.click('[data-ml=fixg]'); print('fixed',g.input_value('#gm9'),g.inner_text('#tg9'))
    g.check('#my9'); g.fill('#gm9','a.person@aol.com'); g.click('[data-ml=go]'); g.wait_for_timeout(300); print('blocked',g.locator('#gm9').count(),g.locator('.er9').is_hidden())
    g.click('#gh9 [data-ml=own]'); g.wait_for_timeout(300); print('own',g.get_attribute('.md9 [data-ml=own]','aria-checked'),'over',g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")); print(er); b.close()
