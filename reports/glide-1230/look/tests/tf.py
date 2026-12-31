from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900}); g.on('pageerror',lambda e:er.append(str(e)[:200])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(1500); g.screenshot(path=f'dash/T{w}jobs.png'); print(w,'about y',g.evaluate("Math.round(document.querySelector('.ab').getBoundingClientRect().top)"),'apply y',w)
    for t in('apps','auto','res'):
        g.click(f'.tabs [data-t={t}]'); g.wait_for_timeout(1300); g.screenshot(path=f'dash/T{w}{t}.png'); print(t,g.evaluate("document.documentElement.scrollWidth-innerWidth"),g.evaluate("document.documentElement.scrollHeight"))
    g.locator('#shelf .pg').first.click(); g.wait_for_timeout(500); print('reader',g.locator('#shelf dialog').is_visible()); g.locator('#shelf .x').click()
    for t,m in(('plan','[data-t=plan]'),('set','[data-a=acc]')): g.click('#me'); g.click('#menu '+m); g.wait_for_timeout(800); g.screenshot(path=f'dash/T{w}{t}.png'); print(t,g.is_visible('#'+t))
    g.click('.tabs [data-t=jobs]'); g.wait_for_timeout(600)
    for q in('free','pack','pro'): g.click(f'[data-p={q}]'); g.wait_for_timeout(500); print(q,g.inner_text('#ta'),'autopilot sell',g.locator('.sell9').count())
    g.click('#ta'); g.wait_for_timeout(1700); print(g.inner_text('#say'),g.get_attribute('#ta','class')); g.wait_for_timeout(5200); print(g.inner_text('#ta'),er); b.close()
