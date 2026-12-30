/* Tailoring guide, "Four changes": each button shows the sample with only that change applied, and its one note.
   Without this script every version and every note is on the page, so nothing is lost. */
(function(){
  var sec=document.getElementById('four-changes');if(!sec)return;
  var btns=[].slice.call(sec.querySelectorAll('.gb-pick button')),list=sec.querySelector('ul.gb-vars'),notes=[].slice.call(sec.querySelectorAll('.gb-notes>li'));
  if(!btns.length||!list)return;
  var lines=[].slice.call(list.children),byNeed=[1,2,0,3]; // the posting asks for scheduling, onboarding, escalations, cash
  function show(k){
    var name=btns[k].textContent.trim();
    btns.forEach(function(b,i){b.setAttribute('aria-pressed',String(i===k))});
    [].forEach.call(sec.querySelectorAll('.gb-vars'),function(box){(box===list?lines:[box]).forEach(function(line){
      var all=[].slice.call(line.querySelectorAll('.gb-v')),pick=all.filter(function(v){var t=v.querySelector('.gb-tag');return t&&t.textContent.trim()===name})[0]||all[0];
      all.forEach(function(v){v.hidden=v!==pick});
    })});
    (name==='Bullet order'?byNeed.map(function(i){return lines[i]}):lines).forEach(function(l){if(l)list.appendChild(l)});
    notes.forEach(function(n,i){n.hidden=i!==k});
  }
  btns.forEach(function(b,i){b.addEventListener('click',function(){show(i)})});
  show(1);
})();
