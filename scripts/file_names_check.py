"""file_names_check.py (12-29): every download button saves as First-Last-Resume.pdf. Run in a copy of the site: py scripts/file_names_check.py
Success page (paid, code, Pro, Clean up), results on both Tailor pages, saved resumes in the account; 390 and 1440. Server and sign-in are mocked."""
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import json,sys,threading,functools,http.server
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory='.')); threading.Thread(target=sv.serve_forever,daemon=True).start(); B=f'http://127.0.0.1:{sv.server_port}'
F=dict(resume_pdf_base64='JVBERi0xLjQK',resume_docx_base64='UEsDBA==',cover_pdf_base64='JVBERi0xLjQK',cover_docx_base64='UEsDBA==',cover_letter_text='Dear team',email='a@example.com')
def fn(p): return dict(resume=dict(pdf=p+'-Resume.pdf',docx=p+'-Resume.docx'),cover_letter=dict(pdf=p+'-Cover-Letter.pdf',docx=p+'-Cover-Letter.docx'))
T='Zoë Müller\nNurse\nReno | z@example.com\nEXPERIENCE\nNurse, Pine\n'
STUB="""window.supabase={createClient(){const U={id:'u1',email:'a@example.com',user_metadata:{}};const rows=ROWS;
const q=t=>{let one=false,id=null;const o=new Proxy({},{get(_,k){if(k==='then')return(r)=>{let d=t==='resumes'?(id?rows.filter(x=>x.id===id):rows):[];r({data:one?(d[0]||null):d,error:null,count:d.length})};
return(...a)=>{if(k==='single'||k==='maybeSingle')one=true;if(k==='eq'&&a[0]==='id')id=a[1];return o}}});return o};
return{auth:{getUser:async()=>({data:{user:U}}),getSession:async()=>({data:{session:{access_token:'t',user:U}}}),refreshSession:async()=>({data:{session:{access_token:'t',user:U}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}}},from:q,rpc:async()=>({data:null,error:null}),storage:{from:()=>({})}}}};"""
def row(i,text,urls): 
    d=dict(id=i,title='Saved '+i,target_role='',target_company='',created_at='2026-12-28T10:00:00Z',tailored_resume_text=text,resume_text=text,cover_letter_text='x',resume_pdf_url=None,resume_docx_url=None,cover_pdf_url=None,cover_docx_url=None)
    if urls:
        for k,f in(('resume_pdf_url','resume.pdf'),('resume_docx_url','resume.docx'),('cover_pdf_url','cover.pdf'),('cover_docx_url','cover.docx')): d[k]=f'https://jjiizicwjldusuteffnb.supabase.co/storage/v1/object/sign/saved-resumes/u1/{i}/{f}?token=tok.1'
    return d
ROWS=[row('r1',T,True),row('r2','JOSÉ DE LA CRUZ\nCook\nReno | a@example.com',False),row('r3','王小明\n工程师\n',True),row('r4','<img src=x onerror="window.__pwn=1"> Lee\nCook',False)]
bad=0
def eq(n,g,w):
    global bad
    ok=g==w; bad+=not ok; print('ok  ' if ok else 'FAIL',n,'' if ok else f'got {g} want {w}')
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (390,1440):
        def page(ans=None):
            c=b.new_context(viewport={'width':w,'height':900},accept_downloads=True); 
            def r(x):
                u=x.request.url
                if 'supabase-js' in u: return x.fulfill(content_type='text/javascript',body=STUB.replace('ROWS;',json.dumps(ROWS)+';',1))
                if u.startswith(B) or 'cdn' in u or 'unpkg' in u: return x.continue_()
                if 'n8n.' in u:
                    body=json.loads(x.request.post_data or '{}'); a=ans(body) if ans else {'ok':True}
                    return x.fulfill(content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(a))
                x.abort()
            c.route('**/*',r); g=c.new_page(); g.errs=[]; g.on('pageerror',lambda e:g.errs.append(str(e)[:160])); return g
        names=lambda g,sel:g.evaluate("s=>[...document.querySelectorAll(s)].map(a=>a.download)",sel)
        want=lambda x:[x+'-Resume.pdf',x+'-Resume.docx',x+'-Cover-Letter.pdf',x+'-Cover-Letter.docx']
        for kind,res,exp in (('code',dict(F,resume_text=T,file_names=fn('Zoe-Muller')),'Zoe-Muller'),('Pro, old answer without names',dict(F,resume_text=T),'Zoe-Muller'),('unsafe names',dict(F,resume_text=T,file_names=fn('x" onmouseover="alert(1)')),'Zoe-Muller'),('no name',dict(F,resume_text='EXPERIENCE\nCook'),None)):
            for tool in('tailor','cleanup'):
                g=page(); g.goto(B+'/success.html'); g.evaluate("([r,t])=>sessionStorage.setItem('resumegoPromoResult',JSON.stringify({result:r,tool:t,pages:'2'}))",[res,tool]); g.goto(B+'/success.html?promo=1'); g.wait_for_timeout(700)
                eq(f'{w} success {kind} {tool}',names(g,'#downloadBtns a[download]'),want(exp) if exp else ['Resume.pdf','Resume.docx','Cover-Letter.pdf','Cover-Letter.docx'])
                if kind=='code' and tool=='tailor':
                    with g.expect_download() as d: g.click('#downloadBtns a[download]')
                    eq(f'{w} the saved file itself',d.value.suggested_filename,'Zoe-Muller-Resume.pdf'); eq(f'{w} no script errors',g.errs,[])
                    e=g.locator('#editResumeLink'); g.wait_for_timeout(300)
        g=page(lambda body:dict(F,resume_text=T,file_names=fn('Zoe-Muller')) if body.get('mode')=='fulfill' else {}); g.goto(B+'/success.html?session_id=cs_test_abcdefghij12345'); g.wait_for_timeout(2500); eq(f'{w} success paid $1',names(g,'#downloadBtns a[download]'),want('Zoe-Muller'))
        for path in('/tailor/','/tailor.html'):
            g=page(); g.goto(B+path); g.evaluate("([r,k])=>sessionStorage.setItem(k,JSON.stringify(r))",[dict(F,resume_text=T,file_names=fn('Zoe-Muller')),'x']); g.wait_for_timeout(600)
            g.evaluate("""async r=>{const m=await import('/assets/tailor-progress.js?v=20261229c');const p=m.showWorkspaceProgress({resume:r.resume_text,job_posting:'job',include_cover_letter:true,user_email:'a@example.com'});p.done(r)}""",dict(F,resume_text=T,file_names=fn('Zoe-Muller'))); g.wait_for_timeout(2500); eq(f'{w} result on {path}',names(g,'a.tp-download'),want('Zoe-Muller'))
        g=page(lambda body:dict(F,id=body.get('resume_id'),resume_text=next((x['tailored_resume_text'] for x in ROWS if x['id']==body.get('resume_id')),'')) if body.get('mode')=='get_resume' else {'ok':True})
        g.goto(B+'/account.html'); g.wait_for_timeout(2500); n=g.locator('[data-resume-id] [data-action=open]').count(); print('   account rows',n,g.url,g.errs[:2])
        for i,exp in(('r1','Zoe-Muller'),('r2','Jose-De-La-Cruz'),('r3',None),('r4',None)):
            try:
                g.evaluate("i=>document.querySelector(`[data-resume-id=\"${i}\"] [data-action=open]`).click()",i); g.wait_for_timeout(900)
                got=names(g,'.modal__downloads a[download]'); 
                if i=='r4': print('   html in the name line ->',got[0], 'script ran:',g.evaluate('window.__pwn||false')); eq(f'{w} account {i} safe',all(x.replace('-','').replace('.','').isalnum() for x in got) and not g.evaluate('window.__pwn||false'),True)
                else: eq(f'{w} account {i}',got,want(exp) if exp else ['Resume.pdf','Resume.docx','Cover-Letter.pdf','Cover-Letter.docx'])
                if i=='r1': eq(f'{w} account stored link asks for the name',g.evaluate("document.querySelector('.modal__downloads a').href.split('?')[1]"),'token=tok.1&download=Zoe-Muller-Resume.pdf')
                g.keyboard.press('Escape'); g.wait_for_timeout(300)
            except Exception as e: bad+=1; print('FAIL',w,i,str(e)[:200])
    b.close()
print('BAD',bad); sys.exit(1 if bad else 0)
