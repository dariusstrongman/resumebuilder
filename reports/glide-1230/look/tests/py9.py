from playwright.sync_api import sync_playwright
import sys,re
w=int(sys.argv[1])
top=lambda t:None if 'not listed' in t else max(float(x) for x in re.findall(r'\d+(?:\.\d+)?',t))*(1000 if 'k' in t else 2080)
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if w>900 else 844}); g.set_default_timeout(5000); g.on('pageerror',lambda e:er.append(str(e)[:300])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(900)
    T=lambda s:g.inner_text(s).replace('\n',' | ')
    print('list',g.locator('#list .job').count(),T('#jobs h1')); g.click('#jobs .head .btn'); g.wait_for_timeout(400); g.click('[data-g=unit] [data-c=year]')
    bad=0; prev=999
    for add in [None,'Assistant manager','District manager']:
        if add: g.click(f'[data-add="{add}"]')
        prev=999
        for v in [0,30000,45000,50000,56000,60000,64000,70000,90000,106000,130000,133000,180000,250000,900000]:
            g.fill('#fyn',str(v)); g.wait_for_timeout(430); n=int(T('#fn')); rows=[x for x in g.locator('.pr9s small').all_inner_texts()]
            for r in rows:
                t=top(r.split(', ',1)[1])
                if v and t is not None and t<v: bad+=1; print('BAD',v,r)
            if n>prev: bad+=1; print('GREW',v,prev,n)
            if len(rows)!=min(3,n): bad+=1; print('ROWS',v,n,rows)
            prev=n
            if v in (0,60000,106000,250000): print(add,v,n,[r.split(', ',1)[1] for r in rows],T('.no9p') if g.locator('.no9p').count() else '')
    g.screenshot(path=f'dash/PL{w}.png')
    g.click('#np'); g.wait_for_timeout(450); print('no unlisted at 900k',T('#fn'),T('.pr9s')); g.fill('#fyn','60000'); g.wait_for_timeout(450); n=int(T('#fn')); g.click('#fg'); g.wait_for_timeout(700)
    L=g.evaluate("[...document.querySelectorAll('#list .job')].map(e=>[...e.querySelectorAll('.s')].pop().textContent)"); print('shown',n,len(L),T('#jobs h1'),L[:4]); bad+=(n!=len(L))+sum(1 for r in L if (top(r) or 0)<60000)
    g.click('#list .job >> nth=2'); g.wait_for_timeout(400); print('detail',T('#det')[:260]); g.screenshot(path=f'dash/PL{w}l.png')
    if w>900:
        g.click('.tabs [data-t=auto]'); g.wait_for_timeout(500); g.click('[data-pu=year]')
        for v in [40000,60000,250000]: g.fill('#rpn',str(v)); g.wait_for_timeout(500); print('rules',v,T('.ct9'))
        g.click('#mr2'); g.select_option('#un9',index=1); g.wait_for_timeout(500); print('skip unlisted',T('.ct9')); assert T('#f1')=='0'
    print('BAD',bad,er); b.close()
