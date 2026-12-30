/* Copy buttons: .copy-btn with data-copy="<id of the text>". If the browser refuses the clipboard, the text is copied the old way;
   if that is refused too, it is selected and the button says to press Ctrl+C. */
document.querySelectorAll('.copy-btn').forEach(function(btn){
  var label=btn.textContent;
  function say(t,ok){btn.textContent=t;btn.classList.toggle('copied',ok);clearTimeout(btn._t);btn._t=setTimeout(function(){btn.textContent=label;btn.classList.remove('copied')},ok?2000:4000)}
  btn.addEventListener('click',function(){
    var el=document.getElementById(btn.dataset.copy);if(!el)return;
    var txt=el.innerText||el.textContent;
    function byHand(){
      var ta=document.createElement('textarea'),ok=false;ta.value=txt;ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(ta);ta.select();
      try{ok=document.execCommand('copy')}catch(e){}
      ta.remove();if(ok)return say('Copied',true);
      var r=document.createRange(),s=getSelection();r.selectNodeContents(el);s.removeAllRanges();s.addRange(r);
      say(/Mobi|Android/i.test(navigator.userAgent)?'Selected, tap Copy':'Selected, press '+(/Mac/.test(navigator.platform)?'Cmd':'Ctrl')+'+C',false);
    }
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(function(){say('Copied',true)},byHand);else byHand();
  });
});
