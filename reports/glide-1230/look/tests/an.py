from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600); T=lambda s:g.inner_text(s).replace('\n',' | ')
    g.click('#me'); print('menu',T('#menu [data-a=me]')); g.keyboard.press('Escape'); g.mouse.click(5,400)
    g.click('.tabs [data-t=auto]'); g.wait_for_timeout(500); print(T('#an9')); g.screenshot(path=f'dash/AN{w}.png',full_page=True)
    g.click('#an9 [data-an] >> nth=0'); g.wait_for_timeout(500); print(T('#an9 .mi9'),T('#toast')); g.click('#toast button'); g.wait_for_timeout(300); assert g.locator('#an9 .aq9:not(.rp9)').count()==2
    g.click('#an9 .aq9:not(.rp9) >> nth=0 >> button >> nth=1'); g.wait_for_timeout(300); g.click('#an9 .aq9:not(.rp9) button >> nth=0'); g.wait_for_timeout(500); print('all',T('#an9')); assert g.locator('#menu em').count()==0 and g.locator('.mi9').count()==0; g.screenshot(path=f'dash/ANr{w}.png')
    g.click('[data-s9=new]'); g.wait_for_timeout(500); print([x for x in g.locator('.stp9').all_inner_texts()]); g.screenshot(path=f'dash/ANnew{w}.png',full_page=True)
    g.click('#an9 [data-me9]'); g.wait_for_timeout(500); print('settings',T('#pane .ready')); print('over',g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"),er); b.close()
