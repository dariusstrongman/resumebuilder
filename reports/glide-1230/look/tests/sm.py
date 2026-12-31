# smoothness audit: worst frame (4x slower CPU), things that jump without gliding, scroll jumps, lost focus
from playwright.sync_api import sync_playwright
import sys
w=int(sys.argv[1]); part=sys.argv[2]; wide=w>900
JS="""()=>{window.LS=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LS.push({v:e.value,t:e.startTime,s:e.sources.filter(x=>x.node).map(x=>{const n=x.node.nodeType==1?x.node:x.node.parentNode;return n?((n.id?'#'+n.id:n.tagName.toLowerCase()+'.'+String(n.className).split(' ')[0])+' '+Math.round(x.currentRect.x-x.previousRect.x)+','+Math.round(x.currentRect.y-x.previousRect.y)):''})}))).observe({type:'layout-shift',buffered:false});window.F=[];let p=performance.now();const f=t=>{F.push(t-p);p=t;requestAnimationFrame(f)};requestAnimationFrame(f)}"""
with sync_playwright() as p:
    b=p.chromium.launch(); er=[]; g=b.new_page(viewport={'width':w,'height':900 if wide else 844}); g.set_default_timeout(4000); g.on('pageerror',lambda e:er.append(str(e)[:200])); g.goto('http://127.0.0.1:4632/dashboard.html'); g.wait_for_timeout(800); g.evaluate(JS); c=g.context.new_cdp_session(g); c.send('Emulation.setCPUThrottlingRate',{'rate':4}); g.wait_for_timeout(500)
    st="()=>({x:document.querySelector('.tabs')?.getBoundingClientRect().x,l:document.querySelector('header .logo,header a,header svg')?.getBoundingClientRect().x,y:scrollY,ls:document.querySelector('#list')?.scrollTop,ff:document.querySelector('#ff')?.scrollTop,cw:document.documentElement.clientWidth})"
    def act(name,fn,keep=True,focus=None):
        a=g.evaluate(st); g.evaluate("(LS=[],F=[])")
        try: fn()
        except Exception as e: print('SKIP',name,str(e).split('\n')[0][:110]); return
        g.wait_for_timeout(650); z=g.evaluate(st); F=g.evaluate("F"); L=g.evaluate("LS"); bad=[]
        if max(F)>50: bad.append(f'slow frame {max(F):.0f}ms')
        if abs((a['l'] or 0)-(z['l'] or 0))>.6 or a['cw']!=z['cw']: bad.append(f"page moved sideways {a['l']}->{z['l']} width {a['cw']}->{z['cw']}")
        if keep and abs(a['y']-z['y'])>2: bad.append(f"scroll {a['y']:.0f}->{z['y']:.0f}")
        if keep and a['ls'] and z['ls'] is not None and abs(a['ls']-z['ls'])>2: bad.append(f"list scroll {a['ls']:.0f}->{z['ls']:.0f}")
        if focus and g.evaluate("document.activeElement?.matches?.(%r)"%focus) is not True: bad.append('focus lost: '+str(g.evaluate("document.activeElement.id||document.activeElement.className||document.activeElement.tagName")))
        v=sum(x['v'] for x in L)
        if v>.004: bad.append(f'jumped {v:.3f} '+'; '.join(dict.fromkeys(s for x in L for s in x['s'] if s))[:230])
        print(('** ' if bad else 'ok ')+name+('  '+' | '.join(bad) if bad else ''))
    C=lambda s:(lambda:g.click(s)); tab=lambda t:C(f'.tabs [data-t={t}]')
    if part=='a':
        for t in ['apps','auto','res','jobs','apps','jobs']: act('tab '+t,tab(t),False)
        act('scroll list',lambda:g.evaluate("document.querySelector('#list').scrollTop=500")); 
        act('pick job',C('#list .job >> nth=7')); 
        if not wide: act('back to list',C('#bk'),False)
        act('pick job 2',C('#list .job >> nth=8'))
        act('tailor switch',C('#sw')); act('tailor switch back',C('#sw')); act('show more',C('#mb')); act('show less',C('#mb')); act('save',C('#det .acts .btn >> nth=-1')); act('apply',C('#ta')); g.wait_for_timeout(3000); act('applying steps',lambda:g.wait_for_timeout(2500))
        if not wide: act('back to list',C('#bk'),False)
        act('sort',lambda:g.select_option('#so','m'),False); act('profile menu',C('#me')); act('profile menu close',C('#me'))
        for k in ['pack','free','pro']: act('plan '+k,C(f'[data-p={k}]'))
        act('open search',C('#jobs .head .btn')); act('add job',C('[data-add] >> nth=0')); act('remove job',C('[data-rm] >> nth=1')); act('type job',lambda:(g.fill('#ft','buyer'),g.press('#ft','Enter')),focus='#ft'); act('near',C('[data-g=remote] [data-c=no]')); act('pay typed',lambda:g.fill('#fyn','24'),focus='#fyn'); act('pay +',C('[data-dl=fy] [data-d="1"]')); act('year',C('[data-g=unit] [data-c=year]')); act('no unlisted',C('#np')); act('more filters',C('#mr')); act('filter chip',C('[data-c="Full-time"]')); act('close search',lambda:g.keyboard.press('Escape'))
        def drag():
            r=g.locator('[data-dl=fy] input[type=range]').bounding_box(); y=r['y']+r['height']/2; g.mouse.move(r['x']+30,y); g.mouse.down(); [g.mouse.move(r['x']+30+i*8,y) for i in range(30)]; g.mouse.up()
        act('open search again',C('#jobs .head .btn')); act('drag pay',drag); act('show jobs',C('#fg'),False)
    if part=='b':
        act('tab apps',tab('apps'),False); act('open stack',C('#c2+.pile')); act('close stack',C('.less')); act('saved',C('#svb')); act('saved close',C('#svb')); act('past',C('#pb'),False); act('past close',C('#pb'),False); act('open panel',C('#c2 .app >> nth=0')); act('answers',C('.dr9 summary')); act('close panel',C('.dr9[open] [data-x]')); act('code panel',C('#c0 .app:has-text("Shop Lead")')); act('type code',lambda:g.type('.cd9 input','K7TQ2MXA'),focus='.cd9 input'); act('finish code',C('.cd9 .btn')); act('undo',C('#toast button')); act('questions',C('#c0 .app:has-text("Store Manager")')); act('close q',C('#cl')); act('search apps',lambda:g.type('#as9','store'),focus='#as9'); act('clear',lambda:g.fill('#as9','')); act('interview',lambda:(g.click('#c2 .app >> nth=0'),g.click('.dr9[open] [data-mv="3"]'))); g.wait_for_timeout(2500); act('cards sent by themselves',lambda:g.wait_for_timeout(3500)); act('add job',C('#apps .head .btn')); act('add close',C('.ad9 [data-x]')); act('free board',C('[data-p=free]')); act('yes applied',C('[data-y="1"] >> nth=0')); act('pro board',C('[data-p=pro]'))
    if part=='c':
        act('tab auto',tab('auto'),False); act('live steps',lambda:g.wait_for_timeout(2500)); act('done today',lambda:g.wait_for_timeout(5500)); act('pause',C('#pw')); act('unpause',C('#pw')); act('mode up',C('[data-m="2"]')); act('mode ok',C('[data-w="1"]')); act('answer',C('[data-v="1"]')); act('answer all',C('[data-v="all"]')); act('filter log',C('[data-f=skip]')); act('all log',C('[data-f=all]')); act('miles +',C('[data-dl=rm] [data-d="1"]')); act('job idea',C('.sg9 [data-j]:visible >> nth=0')); act('type job',lambda:(g.fill('#aj9','buyer'),g.press('#aj9','Enter')),focus='#aj9'); act('remove job',C('.jb9 .tag9 >> nth=1')); act('year',C('[data-pu=year]')); act('more rules',C('#mr2'),focus='#mr2'); act('pick hours',lambda:g.select_option('select[data-k=hours]',index=1)); act('fewer rules',C('#mr2')); act('first time',C('[data-s9=new]'),False); act('tick',C('#ag')); act('start',C('#st9'),False)
    if part=='d':
        act('tab resumes',tab('res'),False); act('open older',lambda:g.evaluate("document.querySelector('#shelf').shadowRoot.querySelector('#pl').click()"),False); act('menu',C('#me')); act('settings',C('#menu [data-a=me]'),False)
        for a in ['find','acc','api','data','me']: act('settings '+a,C(f'#anav [data-a={a}]'),False)
        act('to plan',C('#pp'),False)
        for k in ['pack','free','pro']: act('plan page '+k,C(f'[data-p={k}]'),False)
        act('jump box',lambda:g.keyboard.press('Control+k')); act('jump type',lambda:g.keyboard.type('store'),focus='.pal input'); act('jump close',lambda:g.keyboard.press('Escape'))
        act('jobs',tab('jobs'),False)
        for i in range(4): act('key j',lambda:g.keyboard.press('j'))
    print('errors',er); b.close()
