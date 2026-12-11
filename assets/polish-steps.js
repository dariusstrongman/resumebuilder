/* Local, dependency-free navigation for the phone How it works deck. */
(function(){
var track=document.querySelector('.steps'),nav=document.querySelector('.steps-nav');if(!track||!nav)return;
var cards=[].slice.call(track.children),prev=nav.querySelector('[data-step-prev]'),next=nav.querySelector('[data-step-next]'),dots=nav.querySelector('[data-step-dots]');
function index(){var edge=track.getBoundingClientRect().left+parseFloat(getComputedStyle(track).paddingLeft),best=0,dist=Infinity;
 cards.forEach(function(card,i){var d=Math.abs(card.getBoundingClientRect().left-edge);if(d<dist){best=i;dist=d}});return best}
function mark(){var i=index();prev.disabled=i===0;next.disabled=i===cards.length-1;
 [].forEach.call(dots.children,function(b,n){b.setAttribute('aria-current',n===i?'true':'false')})}
function go(i){i=Math.max(0,Math.min(cards.length-1,i));var padding=parseFloat(getComputedStyle(track).paddingLeft);
 track.scrollTo({left:track.scrollLeft+cards[i].getBoundingClientRect().left-track.getBoundingClientRect().left-padding,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
cards.forEach(function(card,i){var b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Show step '+(i+1));b.setAttribute('aria-controls','how-steps');b.addEventListener('click',function(){go(i)});dots.appendChild(b)});
prev.addEventListener('click',function(){go(index()-1)});next.addEventListener('click',function(){go(index()+1)});
track.addEventListener('scroll',mark,{passive:true});
track.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(index()+(e.key==='ArrowRight'?1:-1))}});
addEventListener('resize',mark);mark();
})();
