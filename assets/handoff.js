/* assets/handoff.js (ATSHack v3, 12-03)
   Carries the resume and the job posting from the home page form to the tailor form, in this browser only.
   - put(v): the home page stores {mode, job, resumeText, file, fileName, at} in IndexedDB (a File survives as-is).
   - On the tailor page (#resumeForm), the stored inputs are read once, deleted, and filled into the SAME fields
     the live form uses (#jobText, #resumeText, the upload zone), the way app.js's upsellFromGrader() does it.
   - putBuilder(v) (12-12): the home tool's Edit it myself path stores {resumeText, file, fileName, at} under key 'builder';
     the builder's import screen (#/import) reads it once, deletes it, and prefills its own file/paste input. The tailor page never reads that key.
   The Tailor success page's "Open in the builder" (12-12) stores {resumeText, tailorSession, at} under the same key; tailorSession is the paid Tailor
   Checkout session id, which the builder's pay workflow checks with Stripe so that resume downloads with no second $1.
   Nothing is sent anywhere by this file. Older than 30 minutes = ignored. */
(function(){
var DB='atshack-handoff',ST='h',KEY='latest',MAX_AGE=30*60*1000;
function open(){return new Promise(function(res,rej){if(!window.indexedDB)return rej(new Error('no indexedDB'));var r;try{r=indexedDB.open(DB,1)}catch(e){return rej(e)}
 r.onupgradeneeded=function(){r.result.createObjectStore(ST)};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}})}
function put(v,k){return open().then(function(db){return new Promise(function(res,rej){var tx=db.transaction(ST,'readwrite');tx.objectStore(ST).put(v,k||KEY);tx.oncomplete=function(){db.close();res()};tx.onerror=function(){rej(tx.error)}})})}
function take(){return open().then(function(db){return new Promise(function(res){var tx=db.transaction(ST,'readwrite'),s=tx.objectStore(ST),g=s.get(KEY),v=null;g.onsuccess=function(){v=g.result||null;s.delete(KEY)};
 tx.oncomplete=function(){db.close();res(v)};tx.onerror=function(){res(null)}})}).catch(function(){return null}).then(function(v){
 if(!v){try{var raw=sessionStorage.getItem('atshack-handoff');if(raw){sessionStorage.removeItem('atshack-handoff');v=JSON.parse(raw)}}catch(e){}}
 return v&&v.at&&Date.now()-v.at<MAX_AGE?v:null})}
window.ATSHandoff={put:put,take:take,putBuilder:function(v){return put(v,'builder')}};

/* reader: only on the tailor form */
function fill(){var form=document.getElementById('resumeForm');if(!form)return;take().then(function(v){if(!v)return;
 if(v.promo){var pi=document.getElementById('promoCode'),pw=document.getElementById('promoInputWrap'),pt=document.getElementById('promoToggle');if(pi){if(pw)pw.removeAttribute('hidden');if(pt)pt.setAttribute('aria-expanded','true');pi.value=v.promo;pi.dispatchEvent(new Event('input',{bubbles:true}))}}
 if(v.mode==='cleanup'){var cr=document.querySelector('input[name="resumeMode"][value="cleanup"]');if(cr){cr.checked=true;cr.dispatchEvent(new Event('change',{bubbles:true}))}}
 var jt=document.getElementById('jobText');if(jt&&v.job){jt.value=v.job;jt.dispatchEvent(new Event('input',{bubbles:true}))}
 if(v.file&&typeof window.switchResumeTab==='function'){window.uploadedFile=v.file;
  var n=document.getElementById('fileName'),d=document.getElementById('uploadDefault'),k=document.getElementById('uploadDone'),z=document.getElementById('uploadZone');
  if(n)n.textContent=v.fileName||v.file.name;if(d)d.style.display='none';if(k)k.style.display='flex';if(z)z.classList.add('has-file');window.switchResumeTab('upload')}
 else if(v.resumeText){var rt=document.getElementById('resumeText');if(rt)rt.value=v.resumeText;if(typeof window.switchResumeTab==='function')window.switchResumeTab('paste')}
 var got=document.querySelector('[data-got]');if(got)got.hidden=false;
 /* tailor.html only: keep the carried inputs available as an inline preview and editable fields. */
 var bar=document.querySelector('[data-carried]');if(bar){var card=bar.closest('.form-card')||form;
  var preview=bar.querySelector('[data-carried-preview]'),details=bar.querySelector('.carried__details'),body=bar.querySelector('[data-preview-resume]'),jobPreview=bar.querySelector('[data-preview-job]'),ed=bar.querySelector('[data-carried-edit]'),fileURL=null;
  function clearURL(){if(fileURL){URL.revokeObjectURL(fileURL);fileURL=null}}
  function refresh(){var f=window.resumeMode==='paste'?null:window.uploadedFile,rt=document.getElementById('resumeText');
   bar.querySelector('[data-carried-cv]').textContent=f?f.name:'Your pasted resume';
   var j=jt?jt.value:'',jl=j.replace(/\s+/g,' ').trim();bar.querySelector('[data-carried-job]').textContent=jl?'Posting: '+(jl.length>70?jl.slice(0,70)+'…':jl):'No job posting added';
   if(!jobPreview)return;jobPreview.textContent=j;body.replaceChildren();clearURL();
   if(!f){var p=document.createElement('p');p.className='carried__text';p.textContent=rt?rt.value:'';body.appendChild(p);return}
   fileURL=URL.createObjectURL(f);
   if(/\.pdf$/i.test(f.name)&&navigator.pdfViewerEnabled){var pdf=document.createElement('iframe');pdf.className='carried__pdf';pdf.title='Your uploaded resume: '+f.name;pdf.src=fileURL;body.appendChild(pdf)}
   else{var note=document.createElement('p');note.className='carried__text';note.textContent='Your '+(/\.pdf$/i.test(f.name)?'PDF':'Word file')+' is ready. Download the original file to review its contents.';body.appendChild(note)}
   var a=document.createElement('a');a.className='carried__file-link';a.href=fileURL;a.download=f.name;a.textContent='Download your original '+(/\.pdf$/i.test(f.name)?'PDF':'Word file');body.appendChild(a)}
  bar.hidden=false;card.classList.add('is-carried');
  if(preview)preview.addEventListener('click',function(){var show=details.hidden;if(show)refresh();details.hidden=!show;preview.setAttribute('aria-expanded',show?'true':'false');bar.querySelector('.carried__cue').textContent=show?'Hide preview ⌃':'Preview resume and posting ⌄'});
  ed.addEventListener('click',function(){var folded=card.classList.toggle('is-carried');ed.setAttribute('aria-expanded',folded?'false':'true');ed.textContent=folded?'Edit':'Done';
   if(folded)refresh();else if(preview){details.hidden=true;preview.setAttribute('aria-expanded','false');bar.querySelector('.carried__cue').textContent='Preview resume and posting ⌄'}
   if(!folded){var target=document.getElementById('resume-fields');if(target){target.scrollIntoView({block:'nearest',behavior:'auto'});var field=window.resumeMode==='paste'?document.getElementById('resumeText'):document.getElementById('uploadZone');if(field)field.focus({preventScroll:true})}}});
  refresh();addEventListener('pagehide',clearURL)}
 var em=document.getElementById('userEmail');if(em)em.focus({preventScroll:false})})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fill);else fill();
})();

/* ?promo=1 (or ?promo=CODE) opens the promo box on the tailor page and, for a code, prefills it so app.js wirePromo() validates it: one mechanism. */
(function(){try{var q=new URLSearchParams(location.search).get('promo');if(!q)return;function go(){var pi=document.getElementById('promoCode'),pw=document.getElementById('promoInputWrap'),pt=document.getElementById('promoToggle');if(!pi||!pw)return;pw.removeAttribute('hidden');if(pt)pt.setAttribute('aria-expanded','true');if(q!=='1'){pi.value=q;pi.dispatchEvent(new Event('input',{bubbles:true}))}pi.focus({preventScroll:false})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()}catch(e){}})();
