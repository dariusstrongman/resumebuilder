from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]
    for w,h in ((1440,900),(1920,950),(1366,650),(390,844)):
        g=b.new_page(viewport={'width':w,'height':h}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:200])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(600); g.click('#jobs .head .btn'); g.wait_for_timeout(300)
        for t in ['Assistant manager','Shift lead']: g.click(f'[data-add="{t}"]')
        g.wait_for_timeout(500); print(w,h,'count',g.inner_text('#fn')); g.click('#fg'); g.wait_for_timeout(800)
        q=lambda:g.evaluate("(()=>{const l=document.querySelector('#list'),r=l.getBoundingClientRect(),j=[...l.querySelectorAll('.job')],v=j.filter(e=>{const x=e.getBoundingClientRect();return x.top>=r.top-2&&x.bottom<=Math.min(r.bottom,innerHeight)+2&&x.height>20});return {rows:j.length,seen:v.length,listH:l.clientHeight,scrollH:l.scrollHeight,over:getComputedStyle(l).overflowY,bar:getComputedStyle(l).scrollbarWidth,top:l.scrollTop,page:document.documentElement.scrollHeight}})()")
        print('  ',g.inner_text('#jobs h1'),q()); g.screenshot(path=f'dash/LS{w}.png')
        r=g.locator('#list').bounding_box(); g.mouse.move(r['x']+100,r['y']+200)
        for _ in range(8): g.mouse.wheel(0,400); g.wait_for_timeout(60)
        g.wait_for_timeout(300); 
        if w>900:
            g.evaluate("document.querySelector('#list').scrollTop=0"); g.wait_for_timeout(150); one=g.inner_text('#lf9'); g.click('#lf9'); g.wait_for_timeout(700); two=g.inner_text('#lf9'); g.evaluate("document.querySelector('#list').scrollTop=1e6"); g.wait_for_timeout(200); g.evaluate("document.querySelector('#list').scrollTop=1e6"); g.wait_for_timeout(200); end=g.inner_text('#lf9'); g.click('#lf9'); g.wait_for_timeout(1200); print('   line',[one,two,end,g.inner_text('#lf9')]); assert end.endswith('to 102 of 102 jobs') and g.inner_text('#lf9').startswith('1 to')
        print('   after wheel',q(),'page y',g.evaluate('scrollY')); g.close()
    print(er); b.close()
