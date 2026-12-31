from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(500); g.click('.tabs [data-t=auto]'); g.wait_for_timeout(7500)
    H=lambda:g.evaluate("document.documentElement.scrollHeight"); n=lambda:g.locator('.tl9>div').count(); a=H(); print('closed',n(),a,g.inner_text('.lm9'),g.inner_text('.lh9').replace('\n',' ')); g.locator('#lg9').screenshot(path=f'dash/LO{w}a.png')
    g.click('.lm9'); g.wait_for_timeout(500); print('open',n(),H(),g.inner_text('.lm9')); assert H()-a<420; g.evaluate("document.querySelector('.lb9').scrollTop=700"); g.wait_for_timeout(200); g.locator('#lg9').screenshot(path=f'dash/LO{w}b.png')
    g.click('[data-f=skip]'); g.wait_for_timeout(400); print('skipped',n()); g.click('[data-f=you]'); g.wait_for_timeout(400); print('needs you',n(),g.locator('.lm9').count()); g.click('[data-f=all]'); g.wait_for_timeout(300); g.click('.lm9'); g.wait_for_timeout(500); print('closed again',n(),H()); assert n()==5; print(er); b.close()
