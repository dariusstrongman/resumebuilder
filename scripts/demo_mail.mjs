// demo_mail.mjs (12-31): "Their emails", a page of the demo strip only (scripts/demo_all.mjs). It shows the emails a new person gets; nothing here can send one.
//   /demo-mail             the page          /demo-mail/welcome?look=dark      one email as the mail app draws it
// Order, 10-pack and reset are the live emails themselves: email-templates/order-ready.html, ten-pack.html and reset-password.html are made from the code that sends them, with sample
// words in it. Make them again when that code changes; never draw one by hand. The welcome email is decided and not live yet, and the page says so.
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../email-templates/' + f, import.meta.url), 'utf8');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const SITE = 'https://www.atshack.com';
const LIST = [
  { id: 'welcome', when: 'After they create an account. Not live yet', subject: () => 'Your ATSHack account is ready' },
  { id: 'order', when: 'After each resume they buy', subject: (p) => `Your ${p.role} resume is ready` },
  { id: 'pack', when: 'After they buy 10 resumes', subject: () => 'Your ATSHack 10-pack code' },
  { id: 'reset', when: 'When they ask for a new password', subject: () => 'Reset your ATSHack password' }
];
const day = () => new Date(Date.now() + 7 * 864e5).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(' at ', ', ') + ' Central';      // the order page closes after 7 days
const orderMail = (p) => read('order-ready.html').replaceAll('{first}', () => esc(p.first)).replaceAll('{role}', () => esc(p.role)).replaceAll('{until}', day);
const resetMail = (p) => read('reset-password.html').replaceAll('{{ .ConfirmationURL }}', SITE + '/reset-password.html').replaceAll('{{ .Email }}', () => esc(p.email));
/** one email, in the look asked for whatever this computer is set to; its links stay inside the demo */
function mail(id, p, dark) {
  const html = id === 'welcome' ? read('welcome.html') : id === 'order' ? orderMail(p) : id === 'pack' ? read('ten-pack.html') : resetMail(p);
  return html.replace(/@media \(prefers-color-scheme:dark\)/g, dark ? '@media all' : '@media not all').replace('color-scheme:light dark;supported', `color-scheme:${dark ? 'dark' : 'light'};supported`).replace('<meta name="color-scheme" content="light dark">', `<meta name="color-scheme" content="${dark ? 'dark' : 'light'}">`)
    .replace(/(src|href)="https:\/\/www\.atshack\.com/g, (_, a) => a + '="').replace(/href=""/g, 'href="/"').replace(/href="(mailto:[^"]+)"/g, (_, u) => `href="/demo-outside?to=${encodeURIComponent(u)}"`).replace(/target="_blank"/g, '').replace('<head>', '<head><base target="_parent"><style>@font-face{font-family:Figtree;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}</style>');
}

const page = (p) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Their emails</title><style>
@font-face{font-family:Fig;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}
*{box-sizing:border-box}body{margin:0;background:#F6F7F9;color:#0D1526;font:16px/1.5 Fig,system-ui,sans-serif}
main{max-width:1240px;margin:0 auto;padding:32px 28px 56px;display:grid;grid-template-columns:300px minmax(0,1fr);gap:24px 32px;align-items:start}
header{grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap}h1{margin:0 auto 0 0;font-size:28px;line-height:1.2;letter-spacing:-.015em}
fieldset{display:flex;margin:0;padding:3px;border:1px solid #CFD4DE;border-radius:11px;background:#fff}legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
label{position:relative;cursor:pointer}label input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer}label span{display:block;min-height:38px;padding:7px 16px;border-radius:8px;font-weight:600;color:#596275}label:hover span{color:#0D1526}input:checked+span{background:#E4E9F2;color:#0A1A33}input:focus-visible+span{outline:2px solid #2B5FC0;outline-offset:1px}
nav{display:grid;gap:8px}nav a{display:block;padding:14px 16px;border:1px solid #E6E8ED;border-radius:12px;background:#fff;color:inherit;text-decoration:none}nav a:hover{border-color:#CFD4DE}nav a[aria-current]{border-color:#0A1A33;box-shadow:0 0 0 1px #0A1A33}nav a:focus-visible{outline:2px solid #2B5FC0;outline-offset:2px}nav b{display:block;font-weight:650;line-height:1.35;overflow-wrap:anywhere}nav small{display:block;margin-top:3px;font-size:14px;color:#596275}
#stage{display:flex;justify-content:center;min-width:0}#scale{transform-origin:0 0}
#win{width:800px;border:1px solid #CFD4DE;border-radius:14px;background:#fff;overflow:hidden}#win.phone{width:391px;border:8px solid #10151F;border-radius:38px}
#top{display:flex;gap:12px;align-items:center;padding:16px 22px;border-bottom:1px solid #E6E8ED}#top img{width:40px;height:40px;border-radius:50%;padding:7px;background:#F1F3F7}#top b,#top small{display:block;line-height:1.35;overflow-wrap:anywhere}#top b{font-size:18px}#top small{font-size:14px;color:#596275}.phone #top{padding:20px 16px 14px}.phone #top b{font-size:17px}
#win.dark{background:#10151F;color:#F2F4F8}#win.dark #top{border-color:#2A3244}#win.dark #top small{color:#A9B2C3}#win.dark #top img{background:#fff}
iframe{display:block;width:100%;height:520px;border:0}
#not{grid-column:2;margin:0;font-size:14px;color:#596275;text-align:center}
@media(max-width:1180px){main{grid-template-columns:minmax(0,1fr);padding:24px 24px 48px}nav{grid-template-columns:repeat(3,minmax(0,1fr))}#not{grid-column:1}}
@media(max-width:700px){main{padding:20px 16px 40px;gap:16px}h1{flex-basis:100%;font-size:24px}nav{grid-template-columns:minmax(0,1fr)}nav a{padding:12px 14px}fieldset{flex:1}label{flex:1;text-align:center}label span{padding-inline:6px;min-height:44px;padding-block:10px}}
</style></head><body><main><header><h1>Their emails</h1>
<fieldset><legend>Shown on</legend><label><input type="radio" name="on" value="computer"><span>Computer</span></label><label><input type="radio" name="on" value="phone"><span>Phone</span></label></fieldset>
<fieldset><legend>Colors</legend><label><input type="radio" name="look" value="light"><span>Light</span></label><label><input type="radio" name="look" value="dark"><span>Dark</span></label></fieldset></header>
<nav aria-label="Emails">${(p.more || []).map((m) => `<a href="?mail=${m.id}" data-id="${m.id}" data-from="${esc(m.from)}"><b>${esc(m.subject)}</b><small>${esc(m.from)}</small></a>`).join('')}${LIST.map((m) => `<a href="?mail=${m.id}" data-id="${m.id}"><b>${esc(m.subject(p))}</b><small>${m.when}</small></a>`).join('')}</nav>
<div id="stage"><div id="scale"><div id="win"><div id="top"><img src="/assets/brand/icon.svg" alt=""><div><b id="sub"></b><small><span id="from">ATSHack</span>, to ${esc(p.email)}</small></div></div><iframe id="mail" title="The email"></iframe></div></div></div>
<p id="not"><span id="same">We have no dark version of this email, so it is shown as it is.<br></span>Nothing is sent. Receipts, sign-up checks and code emails are not shown: their words are kept elsewhere.</p></main>
<script>(function(){var q=new URLSearchParams(location.search),st=document.getElementById('stage'),sc=document.getElementById('scale'),win=document.getElementById('win'),fr=document.getElementById('mail'),links=[].slice.call(document.querySelectorAll('nav a')),mem={};
try{mem=JSON.parse(sessionStorage.getItem('demo:mail')||'{}')}catch(e){}
var has=function(v,all,or){return all.indexOf(v)<0?or:v},now={mail:has(q.get('mail')||mem.mail,links.map(function(a){return a.dataset.id}),links[0].dataset.id),on:has(q.get('on')||mem.on,['computer','phone'],innerWidth<700?'phone':'computer'),look:has(q.get('look')||mem.look,['light','dark'],'light')},was='';
function fit(){try{var d=fr.contentDocument;if(d&&d.body&&d.body.firstElementChild){fr.style.height='0';fr.style.height=d.documentElement.scrollHeight+'px'}}catch(e){}var k=Math.min(1,st.clientWidth/win.offsetWidth);sc.style.transform=k<1?'scale('+k+')':'';st.style.height=k<1?win.offsetHeight*k+'px':'';st.style.justifyContent=k<1?'flex-start':''}
function draw(){links.forEach(function(a){var on=a.dataset.id===now.mail;if(on){a.setAttribute('aria-current','true');document.getElementById('sub').textContent=a.querySelector('b').textContent;document.getElementById('from').textContent=a.dataset.from||'ATSHack'}else a.removeAttribute('aria-current');a.href='?mail='+a.dataset.id+'&on='+now.on+'&look='+now.look});
['on','look'].forEach(function(n){document.querySelector('input[name='+n+'][value='+now[n]+']').checked=true});win.className=now.on+' '+now.look;document.getElementById('same').hidden=now.mail==='welcome'||now.look==='light';var to='/demo-mail/'+now.mail+'?look='+now.look;if(to!==was){was=to;fr.contentWindow.location.replace(to)}fit();history.replaceState(null,'','?mail='+now.mail+'&on='+now.on+'&look='+now.look);try{sessionStorage.setItem('demo:mail',JSON.stringify(now))}catch(e){}}
links.forEach(function(a){a.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();now.mail=a.dataset.id;draw();if(innerWidth<700)st.scrollIntoView({block:'start'})})});
document.addEventListener('change',function(e){if(e.target.name in now){now[e.target.name]=e.target.value;draw()}});fr.addEventListener('load',fit);addEventListener('resize',fit);document.fonts&&document.fonts.ready.then(fit);draw()})()</script></body></html>`;

/** the demo's answer for its email pages, or null: p = { email, first, role } */
const letter = (x, dark) => `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:26px 24px;font:16px/1.6 system-ui,sans-serif;background:${dark ? '#10151F' : '#fff'};color:${dark ? '#F2F4F8' : '#0D1526'}"><div style="white-space:pre-line;overflow-wrap:anywhere">${esc(x.text)}</div></body>`;
/** p.more: what the demo's mailbox passed on or sent (demo_replies.mjs): { id, from, subject, text, when } */
export function demoMail(path, look, p) {
  const own = (p.more || []).find((x) => path === '/demo-mail/' + x.id); if (own) return { body: letter(own, look === 'dark') };
  if (path === '/demo-mail') return { body: page(p) };
  const m = /^\/demo-mail\/(\w+)$/.exec(path); return m && LIST.some((x) => x.id === m[1]) ? { body: mail(m[1], p, look === 'dark') } : null;
}
