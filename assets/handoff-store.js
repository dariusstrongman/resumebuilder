/* assets/handoff-store.js (12-12): the browser-only handoff store, split out of handoff.js so a page can store a handoff
   (home tool, Tailor success page) without loading the tailor-form filler. window.ATSHandoff = {put, take, putBuilder}.
   Nothing is sent anywhere by this file. Older than 30 minutes = ignored. */
(function(){
var DB='atshack-handoff',ST='h',KEY='latest',MAX_AGE=30*60*1000;
// OWN_SLOT (12-30): each tab keeps its order in its own place, so two tabs never swap resumes. The Builder still writes 'latest'; the newer one wins.
function slot(){try{var id=sessionStorage.getItem('atshack-handoff-tab');if(!id){id='tab-'+Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem('atshack-handoff-tab',id)}return id}catch(e){return KEY}}
// left by tabs that were closed: older than 30 minutes goes
function sweep(s){var c=s.openCursor();c.onsuccess=function(){var r=c.result;if(!r)return;if(/^tab-/.test(r.key)&&!(r.value&&Date.now()-r.value.at<MAX_AGE))r.delete();r.continue()}}
function open(){return new Promise(function(res,rej){if(!window.indexedDB)return rej(new Error('no indexedDB'));var r;try{r=indexedDB.open(DB,1)}catch(e){return rej(e)}
 r.onupgradeneeded=function(){r.result.createObjectStore(ST)};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}})}
function put(v,k){return open().then(function(db){return new Promise(function(res,rej){var tx=db.transaction(ST,'readwrite');tx.objectStore(ST).put(v,k||KEY);sweep(tx.objectStore(ST));tx.oncomplete=function(){db.close();res()};tx.onerror=function(){rej(tx.error)}})})}
function take(){return open().then(function(db){return new Promise(function(res){var tx=db.transaction(ST,'readwrite'),s=tx.objectStore(ST),mine=slot(),g=s.get(mine),l=s.get(KEY),v=null;l.onsuccess=function(){var a=g.result,b=l.result;v=a&&(!b||a.at>=b.at)?a:b||null;s.delete(mine);if(v===b)s.delete(KEY)};
 tx.oncomplete=function(){db.close();res(v)};tx.onerror=function(){res(null)}})}).catch(function(){return null}).then(function(v){
 if(!v){try{var raw=sessionStorage.getItem('atshack-handoff');if(raw){sessionStorage.removeItem('atshack-handoff');v=JSON.parse(raw)}}catch(e){}}
 return v&&v.at&&Date.now()-v.at<MAX_AGE?v:null})}
// What is handed over is read by a person right before they pay: a saved resume keeps its bold words as **words**, and some employers send their posting as HTML. Only whole pairs of bold marks go (a lone star,
// 5**2 and every word stay), and tags only where the posting really is HTML. The page it is read in is never shown: nothing in it runs or loads.
function noMarks(t){return typeof t==='string'?t.replace(/\*\*([^\n*](?:[^\n]*?[^\n*])?)\*\*/g,function(all,words,at,s){return /\w/.test(s.charAt(at-1))?all:words}):t}
function noTags(t){
 if(typeof t!=='string')return t;var P='p|div|br|ul|ol|li|h[1-6]|b|strong|em|i|span|a|table|tr|td|section|script|style|img',read=function(h){return new DOMParser().parseFromString(h,'text/html')},d;
 if(new RegExp('&lt;/?('+P+')\\b','i').test(t))t=read(t).documentElement.textContent;
 if(!new RegExp('</?('+P+')(\\s[^>]*)?/?>','i').test(t))return t;
 d=read(t);d.querySelectorAll('script,style,template,noscript,iframe,object,svg,title').forEach(function(x){x.remove()});d.querySelectorAll('br').forEach(function(x){x.replaceWith('\n')});
 d.querySelectorAll('li').forEach(function(x){x.prepend('\n- ')});d.querySelectorAll('p,div,ul,ol,h1,h2,h3,h4,h5,h6,tr,section,article,table,blockquote').forEach(function(x){x.before('\n');x.after('\n')});
 return d.body.textContent.replace(/[^\S\n]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{3,}/g,'\n\n').replace(/\n+(?=- )/g,'\n').trim()}
function clean(v){return v&&typeof v==='object'?Object.assign({},v,typeof v.resumeText==='string'?{resumeText:noMarks(v.resumeText)}:{},typeof v.job==='string'?{job:noTags(v.job)}:{}):v}
function putTailor(value) {
  value = clean(value);
  return put(value, slot()).catch(function () {
    var fallback = Object.assign({}, value);
    delete fallback.file;
    sessionStorage.setItem('atshack-handoff', JSON.stringify(fallback));
  });
}
window.ATSHandoff={put:put,take:take,putTailor:putTailor,putBuilder:function(v){return put(clean(v),'builder')}};
})();

