// demo_mail.mjs (12-31): "Their emails", a page of the demo strip only (scripts/demo_all.mjs). It shows the emails a new person gets; nothing here can send one.
//   /demo-mail             the page          /demo-mail/welcome?look=dark      one email as the mail app draws it
// Welcome and reset come straight from email-templates/. The order email is drawn from email-templates/tailored-resume-reference.txt (its live words) in the look of the picture on
// how-it-works.html, because its own file is not in this repository. What has no words here is named at the bottom of the page, not made up.
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../email-templates/' + f, import.meta.url), 'utf8');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const SITE = 'https://www.atshack.com';
const LIST = [
  { id: 'welcome', when: 'After they create an account', subject: () => 'Your ATSHack account is ready' },
  { id: 'order', when: 'After each resume they buy', subject: (p) => orderLines(p)[0] },
  { id: 'reset', when: 'When they ask for a new password', subject: () => 'Reset your ATSHack password' }
];
const orderLines = (p) => read('tailored-resume-reference.txt').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.replace('{first}', () => p.first).replace('{role}', () => p.role));

function orderMail(p) {
  const [ready, job, go, also, resume, ...kinds] = orderLines(p).map(esc), F = "Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ready}</title><style>body{margin:0;background:#F6F7FB;color:#141A2C;font-family:${F}}.o{max-width:600px;margin:36px auto 48px;background:#fff;border:1px solid #E3E7F0;border-radius:20px;overflow:hidden}.t{padding:16px 30px;border-bottom:1px solid #E3E7F0}.t img{display:block;width:134px;height:auto}.n{padding:36px 30px 32px;background:#0B1F3A;color:#fff}h1{margin:0;font-size:38px;line-height:1.12;font-weight:600;letter-spacing:-.01em;overflow-wrap:anywhere}.n p{margin:12px 0 0;font-size:17px;line-height:1.5;color:#D5DDEC}.g{display:inline-block;margin-top:20px;padding:15px 26px;border-radius:12px;background:#FFB547;color:#0B1F3A;font-size:18px;font-weight:750;line-height:1.3;text-decoration:none}.r{display:flex;align-items:center;gap:8px;padding:20px 30px;font-size:18px}.r b{margin-right:auto;color:#0B1F3A}.r span{padding:5px 12px;border:1px solid #CBD3E3;border-radius:7px;color:#2B4C86;font-size:16px;font-weight:700}@media(max-width:640px){.o{margin:16px 12px 28px}.t,.r{padding-inline:22px}.n{padding:28px 22px}h1{font-size:31px}}</style></head><body><div class="o"><div class="t"><img src="${SITE}/assets/email/logo.png" alt="ATSHack" width="1130" height="222"></div><div class="n"><h1>${ready}</h1><p>${job}</p><a class="g" href="${SITE}/account.html#resumes">${go}</a><p>${also}</p></div><div class="r"><b>${resume}</b>${kinds.map((k) => `<span>${k}</span>`).join('')}</div></div></body></html>`;
}
function resetMail(p) {
  const t = read('reset-password.html').replace(/^<!--[\s\S]*?-->\s*/, '').replaceAll('{{ .ConfirmationURL }}', SITE + '/reset-password.html').replaceAll('{{ .Email }}', () => esc(p.email)).replaceAll('{{ .SiteURL }}', SITE);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reset your ATSHack password</title><style>body{margin:0;background:#07080a}</style></head><body>${t}</body></html>`;
}
/** one email, in the look asked for whatever this computer is set to; its links stay inside the demo */
function mail(id, p, dark) {
  const html = id === 'welcome' ? read('welcome.html') : id === 'order' ? orderMail(p) : resetMail(p);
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
<nav aria-label="Emails">${LIST.map((m) => `<a href="?mail=${m.id}" data-id="${m.id}"><b>${esc(m.subject(p))}</b><small>${m.when}</small></a>`).join('')}</nav>
<div id="stage"><div id="scale"><div id="win"><div id="top"><img src="/assets/brand/icon.svg" alt=""><div><b id="sub"></b><small>ATSHack, to ${esc(p.email)}</small></div></div><iframe id="mail" title="The email"></iframe></div></div></div>
<p id="not"><span id="same">We have no dark version of this email, so it is shown as it is.<br></span>Nothing is sent. Receipts, sign-up checks and code emails are not shown: their words are kept elsewhere.</p></main>
<script>(function(){var q=new URLSearchParams(location.search),st=document.getElementById('stage'),sc=document.getElementById('scale'),win=document.getElementById('win'),fr=document.getElementById('mail'),links=[].slice.call(document.querySelectorAll('nav a')),mem={};
try{mem=JSON.parse(sessionStorage.getItem('demo:mail')||'{}')}catch(e){}
var has=function(v,all,or){return all.indexOf(v)<0?or:v},now={mail:has(q.get('mail')||mem.mail,links.map(function(a){return a.dataset.id}),'welcome'),on:has(q.get('on')||mem.on,['computer','phone'],innerWidth<700?'phone':'computer'),look:has(q.get('look')||mem.look,['light','dark'],'light')},was='';
function fit(){try{var d=fr.contentDocument;if(d&&d.body&&d.body.firstElementChild){fr.style.height='0';fr.style.height=d.documentElement.scrollHeight+'px'}}catch(e){}var k=Math.min(1,st.clientWidth/win.offsetWidth);sc.style.transform=k<1?'scale('+k+')':'';st.style.height=k<1?win.offsetHeight*k+'px':'';st.style.justifyContent=k<1?'flex-start':''}
function draw(){links.forEach(function(a){var on=a.dataset.id===now.mail;if(on){a.setAttribute('aria-current','true');document.getElementById('sub').textContent=a.querySelector('b').textContent}else a.removeAttribute('aria-current');a.href='?mail='+a.dataset.id+'&on='+now.on+'&look='+now.look});
['on','look'].forEach(function(n){document.querySelector('input[name='+n+'][value='+now[n]+']').checked=true});win.className=now.on+' '+now.look;document.getElementById('same').hidden=now.mail==='welcome'||now.look==='light';var to='/demo-mail/'+now.mail+'?look='+now.look;if(to!==was){was=to;fr.contentWindow.location.replace(to)}fit();history.replaceState(null,'','?mail='+now.mail+'&on='+now.on+'&look='+now.look);try{sessionStorage.setItem('demo:mail',JSON.stringify(now))}catch(e){}}
links.forEach(function(a){a.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();now.mail=a.dataset.id;draw();if(innerWidth<700)st.scrollIntoView({block:'start'})})});
document.addEventListener('change',function(e){if(e.target.name in now){now[e.target.name]=e.target.value;draw()}});fr.addEventListener('load',fit);addEventListener('resize',fit);document.fonts&&document.fonts.ready.then(fit);draw()})()</script></body></html>`;

/** the demo's answer for its email pages, or null: p = { email, first, role } */
export function demoMail(path, look, p) {
  if (path === '/demo-mail') return { body: page(p) };
  const m = /^\/demo-mail\/(\w+)$/.exec(path); return m && LIST.some((x) => x.id === m[1]) ? { body: mail(m[1], p, look === 'dark') } : null;
}
