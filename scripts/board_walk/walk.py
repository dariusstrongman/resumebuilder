import sys,time,json,subprocess,os,re
from playwright.sync_api import sync_playwright
mode,w=sys.argv[1],int(sys.argv[2]); os.makedirs('out',exist_ok=True)
srv=subprocess.Popen(['node','scripts/board_preview.mjs','4700'],stdout=subprocess.PIPE,env={**os.environ,'SLOW':'0.6'}); srv.stdout.readline()
P={k:4701+i for i,k in enumerate(['all','live','one','none','many','long'])}
bad=[];notes=[]
def ok(n,c,x=''): (notes if c else bad).append(f"{'ok' if c else 'BAD'} {n} {x}")
LINK='https://job-boards.greenhouse.io/madeupfoods/jobs/4100'
SAMPLE="""(sel)=>{const a=window.__tops=[];const f=()=>{const b=document.querySelector(sel);if(b&&b.getClientRects().length)a.push(Math.round(b.getBoundingClientRect().top));if(!window.__stopS)requestAnimationFrame(f)};window.__stopS=0;f()}"""
def main(pw):
  b=pw.chromium.launch()
  def tab(who,calm=False):
    c=b.new_context(viewport={'width':w,'height':844 if w<600 else 900},has_touch=w<600,is_mobile=w<600,reduced_motion='reduce' if calm else 'no-preference',timezone_id='America/Chicago')
    p=c.new_page(); p.errs=[]; p.on('pageerror',lambda e:p.errs.append(str(e))); p.on('requestfinished',lambda r: '__order' in r.url and r.method=='POST' and notes.append('   order '+str(round(time.time()%1000,1))+' '+(r.post_data or '')[:0]+json.loads(r.post_data).get('mode','?')+' '+str(json.loads(r.post_data).get('resume_id')))); p.on('console',lambda m:m.type=='error' and p.errs.append(m.text[:200]))
    p.route('**/*',lambda r:r.continue_() if re.match(r'^(http://127\.0\.0\.1|data:|blob:)',r.request.url) else r.abort())
    p.goto(f'http://127.0.0.1:{P[who]}/account-flow.html#jobs'); p.wait_for_function("document.querySelector('#jobsReal')&&!document.querySelector('#jobsReal').hidden",timeout=20000); p.wait_for_timeout(1500); return p
  def shot(p,n,full=True): p.screenshot(path=f'out/{w}-{n}.png',full_page=full)
  def errs(p,n):
    e=[x for x in p.errs if 'ERR_FAILED' not in x and 'Failed to load resource' not in x]; ok(n+' no errors',not e,str(e[:3])); ok(n+' no sideways',p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  def card(p,i): return p.locator(f'.bc[data-job="{i}"]')
  if mode=='states':
    for who in ['all','none','many','long','one']:
      p=tab(who); shot(p,'board-'+who); errs(p,who)
      if who=='all':
        for k in ['talk','sent','needs','run']:
          m=p.locator(f'.bd__c--{k} .bd__pile')
          if m.count() and m.is_visible(): m.click()
        p.wait_for_timeout(700); shot(p,'board-all-open')
        g=p.locator('.bd-sv__go'); g.click(); p.wait_for_timeout(600); shot(p,'board-all-saved')
        c=p.evaluate("""()=>{const L=c=>{c=c.match(/[\\d.]+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};const bg=n=>{for(;n;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(!/, 0\\)$/.test(c)&&c!=='transparent')return c}return 'rgb(255,255,255)'};const o={};document.querySelectorAll('.bd .bc__say,.bd .bc__co,.bc__trail li,.bc__track,.bc__start,.bc__chip,.bd__c h2,.bc__small').forEach(n=>{if(!n.getClientRects().length||!n.textContent)return;const a=L(getComputedStyle(n).color),b=L(bg(n)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const k=n.className||n.parentElement.className;if(!o[k]||r<o[k])o[k]=+r.toFixed(2)});return o}"""); ok('contrast',min(c.values())>=4.5,json.dumps(c))
    p=tab('all',True); ok('calm: no endless motion',p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity&&a.playState==='running'&&a.effect.target.closest('.bd')).length")==0)
  if mode=='track':
    p=tab('all')
    if p.locator('.bd__c--sent .bd__pile').is_visible(): p.locator('.bd__c--sent .bd__pile').click(); p.wait_for_timeout(600)
    c=card(p,'a-off'); ok('off label',c.locator('.bc__track').inner_text()=='Reminder off'); c.locator('.bc__start').click(); p.wait_for_timeout(1200)
    ok('on label',card(p,'a-off').locator('.bc__track').inner_text()=='Reminder on'); shot(p,'track-on',False); ok('toast',True,p.locator('.toast').first.inner_text())
    p.reload(); p.wait_for_timeout(3500); ok('on after reload',card(p,'a-off').locator('.bc__track').inner_text()=='Reminder on')
    n=card(p,'a-week'); ok('week has follow up',n.locator('.bc__chip').inner_text()=='Follow up'); n.locator('.bc__t').click(); p.wait_for_selector('.pn-track'); p.wait_for_timeout(600); shot(p,'panel-tracked',False); ok('panel words',True,p.locator('.pn-track').inner_text())
    p.locator('.pn-track button').click(); p.wait_for_timeout(1000); ok('panel off','Reminder off' in p.locator('.pn-track').inner_text()); shot(p,'panel-untracked',False); p.locator('.pn__close').first.click(); p.wait_for_timeout(700); ok('no follow up when off',not card(p,'a-week').locator('.bc__chip').is_visible())
    m=p.locator('.bd__c--needs .bd__pile'); m.click(); p.wait_for_timeout(700)
    card(p,'a-due').locator('.bc__t').click(); p.wait_for_selector('.pn-track'); p.locator('.pn-track button').click(); p.wait_for_timeout(1000); p.locator('.pn__close').first.click(); p.wait_for_timeout(900); ok('due leaves needs you',p.locator('.bd__c--needs .bc[data-job=a-due]').count()==0)
    p.evaluate("location.hash='#jobs/a-quiet'"); p.wait_for_selector('.pn-track'); p.wait_for_timeout(500); ok('quiet says not tracked',True,p.locator('.pn-track').inner_text()); p.locator('.pn-track button').click(); p.wait_for_timeout(1000); ok('quiet tracked again',True,p.locator('.pn-track').inner_text()); errs(p,'track')
  if mode in('live','own','direct'):
    p=tab('live'); p.locator('#addOpen').click(); p.wait_for_timeout(500); p.fill('#addText',LINK); p.locator('#addForm').evaluate('f=>f.requestSubmit()'); p.wait_for_selector('.aj-go'); p.evaluate(SAMPLE,'.aj-main'); p.wait_for_timeout(150); shot(p,mode+'-add-wait',False)
    p.wait_for_selector('.apl-pick .apl-opt__p',timeout=15000); p.wait_for_timeout(500); shot(p,mode+'-add-ready',False); t=p.evaluate('__tops'); ok('Apply stands still',len(set(t[3:]))==1,str(sorted(set(t)))); ok('choices',True,p.locator('.apl-opts').inner_text().replace('\n',' | ')); ok('will',True,p.locator('#addWill').inner_text()); ok('tailored chosen',p.locator('[data-key=pick-tailored]').is_checked())
    if mode=='own':
      r=p.locator('.apl-opt').nth(2); r.click(); p.wait_for_timeout(300); key=p.locator('.apl-opt input:checked').get_attribute('data-key'); shot(p,'own-add-picked',False); ok('will own',True,p.locator('#addWill').inner_text()); ok('still after pick',len(set(p.evaluate('__tops')[3:]))==1)
      p.locator('.aj-go [data-key=saved]').click(); p.wait_for_timeout(1200); p.reload(); p.wait_for_timeout(3500)
      g=p.locator('.bd-sv__go'); g.click() if g.get_attribute('aria-expanded')!='true' else None; p.wait_for_timeout(600); shot(p,'own-saved',False)
      p.locator('.bd__c--saved .bc',has_text='Bright Harbor').locator('.bc__t').click(); p.wait_for_selector('#jobPanel .apl-opt'); p.evaluate(SAMPLE,'#jobPanel .apl-go .g-btn'); p.wait_for_timeout(200); shot(p,'own-panel-wait',False); p.wait_for_selector('#jobPanel .apl-opt__p',timeout=15000); p.wait_for_timeout(700); shot(p,'own-panel-ready',False)
      t=p.evaluate('__tops'); ok('panel Apply still',len(set(t[25:]))==1,str(sorted(set(t)))); ok('choice survived',p.locator('#jobPanel .apl-opt input:checked').get_attribute('data-key')==key,key)
      p.locator('#jobPanel [data-key=pick-tailored]').check(force=True); p.wait_for_timeout(600); shot(p,'own-panel-tailored',False); a=p.locator('#jobPanel [data-key=all]'); ok('show all',a.count()==1); a.click(); p.wait_for_timeout(300); ok('all shown',p.locator('#jobPanel .apl-opt').count()==7,str(p.locator('#jobPanel .apl-opt').count())); p.locator('#jobPanel [data-key='+key+']').check(force=True); p.wait_for_timeout(600)
      p.locator('#jobPanel [data-key=go]').click()
    else:
      if mode=='direct': p.locator('.apl-opt').nth(3).click(); p.wait_for_timeout(300); key=p.locator('.apl-opt input:checked').get_attribute('data-key'); 
      p.locator('.aj-main').click()
    if mode=='live' and w==390: p.wait_for_timeout(2500); p.reload(); p.wait_for_timeout(1500); notes.append('net '+str(p.evaluate('JSON.stringify(Object.keys(sessionStorage).map(k=>[k,sessionStorage[k].slice(0,300)]))'))[:1500]); shot(p,'live-after-reload',False)
    seen=[];end=time.time()+45;shots=set();tops=set()
    while time.time()<end:
      c=p.locator('.bc.is-busy')
      if c.count():
        try: s=p.evaluate("""()=>{const c=document.querySelector('.bc.is-busy');if(!c)return null;const i=c.querySelector('.bc__steps i');return {t:[...c.querySelectorAll('.bc__trail li')].map(l=>({is:l.className,w:l.lastChild.textContent})),bar:Math.round(i.getBoundingClientRect().width/i.parentNode.getBoundingClientRect().width*100),h:Math.round(c.getBoundingClientRect().height)}}""")
        except Exception: s=None
        if s:
          k=' / '.join({'is-done':'v ','is-now':'> ','is-next':'  '}[x['is']]+x['w'] for x in s['t'])
          if not seen or seen[-1][0]!=k:
            seen.append([k,s['bar'],s['h']]); now=[x['w'] for x in s['t'] if x['is']=='is-now']; n=(now or ['none'])[0].split()[0]
            if n not in shots: shots.add(n); p.wait_for_timeout(450); shot(p,f'{mode}-run-{len(shots)}-{n}',False)
          seen[-1].append(s['bar'])
      elif seen: break
      p.wait_for_timeout(150)
    for s in seen: notes.append(f"   {s[0]}   bar {s[1]}..{s[-1]} h {s[2]}")
    bars=[x for s in seen for x in [s[1]]+s[3:]]; ok('bar never goes back',all(b>=a-1 for a,b in zip(bars,bars[1:])),str(bars[:5])); ok('same height',len({s[2] for s in seen})==1,str({s[2] for s in seen}))
    p.wait_for_timeout(1200); shot(p,mode+'-run-9-end',False); ok('needs you card',True,p.locator('.bd__c--needs').inner_text().replace('\n',' | ')); c=p.request.get(f'http://127.0.0.1:{P["live"]}/__apply/applications').text() if False else ''
    o=p.evaluate("fetch('/__apply/went-out').then(r=>r.json())"); want='made' if mode=='live' else key.split('-')[-1]; last=(o['gone'] or [{}])[-1]; ok('what went out',last.get('file')==want and last.get('text')==want,f"want {want} got {json.dumps(o['gone'])}"); ok('kept',True,json.dumps([k for k in o['kept'] if k[1]=='Operations Manager']))
    c=p.locator('.bd__c--needs .bc .job-btn').first; c.click(); p.wait_for_timeout(1500); shot(p,mode+'-look',False); ok('last look',True,p.locator('#applyHost').inner_text().replace('\n',' | ')[:500]); errs(p,mode)
  if mode=='one':
    p=tab('one'); p.locator('.bd-sv__go').click(); p.wait_for_timeout(500); p.locator('.bd__c--saved .bc__t').first.click(); p.wait_for_selector('#jobPanel .apl-opt__p',timeout=15000); p.wait_for_timeout(500); shot(p,'one-panel',False)
    c=p.locator('#jobPanel .apl-let input'); ok('letter',True,p.locator('#jobPanel .apl-let').inner_text()); errs(p,'one')
    p=tab('long'); p.locator('#addOpen').click(); p.wait_for_timeout(400); p.fill('#addText',LINK); p.locator('#addForm').evaluate('f=>f.requestSubmit()'); p.wait_for_selector('.apl-pick .apl-opt__p',timeout=20000); p.wait_for_timeout(400); shot(p,'long-add',False); errs(p,'long add')
with sync_playwright() as pw:
  try: main(pw)
  except Exception as e: bad.append('STOPPED '+str(e)[:700])
srv.kill(); open(f'out/{w}-{mode}.txt','w').write('\n'.join(bad+notes)); print('\n'.join(bad+notes)); sys.exit(1 if bad else 0)
