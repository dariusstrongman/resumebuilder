/* assets/handoff-store.js (12-12): the browser-only handoff store, split out of handoff.js so a page can store a handoff
   (home tool, Tailor success page) without loading the tailor-form filler. window.ATSHandoff = {put, take, putBuilder}.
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
function putTailor(value) {
  return put(value).catch(function () {
    var fallback = Object.assign({}, value);
    delete fallback.file;
    sessionStorage.setItem('atshack-handoff', JSON.stringify(fallback));
  });
}
window.ATSHandoff={put:put,take:take,putTailor:putTailor,putBuilder:function(v){return put(v,'builder')}};
})();

// The workspace's Stripe return keeps success.html in charge of fulfillment.
// Only that checkout's tab and session can supply the input text for the preview.
(function () {
  var sid = window.__atshackSid;
  if (location.pathname !== '/success.html' || !sid || new URLSearchParams(location.search).has('pack')) return;
  try {
    if (!sessionStorage.getItem('atshack:workspace:' + sid)) return;
  } catch (_) { return; }
  import('./tailor-flow.js?v=20261224t').then(function (flow) {
    var input = flow.getCheckoutPreview(sid);
    if (input) return import('./tailor-progress.js?v=20261224t').then(function (progress) {
      progress.enhancePaidSuccess(input);
    });
  }).catch(function () {});
})();
