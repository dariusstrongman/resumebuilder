/* The one pop-up for every sample resume (data-enlarge="<sample id>"). Both pages come from /samples/reader/<id>.txt, which
   scripts/refresh_samples.py writes from the same engine files as the picture, the PDF and the Word file. */
(function(){
  if(window.sampleReader)return;window.sampleReader=1;
  var me=document.currentScript,V=(me&&me.src.match(/\?v=\w+/)||[''])[0],d,cur='',back=null,docs={},turn=0;
  function q(s){return d.querySelector(s)}
  function build(){
    d=document.createElement('dialog');d.className='rdr';d.tabIndex=-1;d.setAttribute('aria-labelledby','rdr-t');
    d.innerHTML='<div class="rdr__bar"><b id="rdr-t"></b><span class="rdr__seg" role="group" aria-label="Which version"><button type="button" data-to="before">Original</button><button type="button" data-to="after">Tailored</button></span><span class="rdr__files"><a data-pdf target="_blank" rel="noopener">PDF</a><a data-docx>Word</a></span><button type="button" class="rdr__x">Close</button></div><div class="rdr__v"></div>';
    document.body.appendChild(d);
    d.addEventListener('click',function(e){var b=e.target.closest('[data-to]');if(b)show(b.getAttribute('data-to'));else if(e.target===d||e.target.closest('.rdr__x'))d.close()});
    d.addEventListener('close',function(){document.documentElement.style.overflow='';if(back)back.focus({preventScroll:true})});
  }
  function css(){return new Promise(function(ok){var l=document.createElement('link');l.rel='stylesheet';l.href='/assets/sample-reader.css'+V;l.onload=l.onerror=ok;document.head.appendChild(l)})}
  var styled;
  function load(id){styled=styled||css();return docs[id]=docs[id]||fetch('/samples/reader/'+id+'.txt'+V).then(function(r){if(!r.ok)throw 0;return r.text()}).catch(function(e){delete docs[id];throw e})}
  function seps(){[].forEach.call(d.querySelectorAll('i.sep'),function(s){s.classList.remove('sep--lead');var p=s.previousSibling;while(p&&p.nodeType===3&&!p.textContent.trim())p=p.previousSibling;if(!p)return;var r=document.createRange();r.selectNodeContents(p);var a=r.getClientRects();a=a[a.length-1];var b=s.getBoundingClientRect();if(a&&b.height&&a.top+a.height/2<b.top)s.classList.add('sep--lead')})}
  /* the engine sets the label column to the longest label; so does the pop-up */
  function labels(){var doc=d.querySelector('.doc'),w=0;if(!doc)return;[].forEach.call(doc.querySelectorAll('.doc__k>span:first-child'),function(s){s.style.whiteSpace='nowrap';var r=document.createRange();r.selectNodeContents(s);w=Math.max(w,r.getBoundingClientRect().width);s.style.whiteSpace=''});if(w)doc.style.setProperty('--k',Math.ceil(w)+16+'px')}
  function show(v){
    var box=q('.rdr__v'),f=box.querySelector('[data-of="'+v+'"]'),base=v==='before'?'/samples/original/':'/samples/';
    if(!f){v='after';f=box.querySelector('[data-of=after]');base='/samples/'}
    box.setAttribute('data-v',v);q('.rdr__seg').hidden=!box.querySelector('[data-of=before]');
    q('#rdr-t').innerHTML='';q('#rdr-t').appendChild(document.createTextNode(f.getAttribute('data-name')));
    var s=document.createElement('small');var job=f.getAttribute('data-role');s.textContent=v==='before'?'Sample: what was pasted in':job?'Sample: tailored to '+(/^[aeiou]/i.test(job)?'an ':'a ')+job+' posting':'Example resume, made-up person';q('#rdr-t').appendChild(s);
    [].forEach.call(d.querySelectorAll('[data-to]'),function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-to')===v))});
    q('[data-pdf]').href=base+cur+'.pdf'+V;q('[data-docx]').href=base+cur+'.docx'+V;
  }
  function open(id,v,from){
    var t=++turn;if(!d)build();back=from;
    Promise.all([load(id),styled]).then(function(r){if(t!==turn)return;cur=id;q('.rdr__v').innerHTML=r[0];show(v);if(!d.open)d.showModal();document.documentElement.style.overflow='hidden';d.focus();d.scrollTop=0;labels();seps()})
      .catch(function(){if(t===turn)location.href='/samples/'+id+'.pdf'+V});
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-enlarge]');if(!b||e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();var hero=b.closest('#hy'),v=hero?hero.getAttribute('data-v'):'after'; // the home hero opens the side it is showing
    open(b.getAttribute('data-enlarge'),v==='before'?'before':'after',b);
  });
  document.addEventListener('pointerover',function(e){var b=e.target.closest&&e.target.closest('[data-enlarge]');if(b)load(b.getAttribute('data-enlarge')).catch(function(){})});
  addEventListener('resize',function(){if(d&&d.open)seps()});
})();
