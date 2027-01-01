// The free grader with a stubbed answer, to look at and click. Nothing leaves this computer: no grade, no email, no payment.
//   node scripts/grader_gate_preview.mjs [--port 4782]
//   /resume-grader.html                 any text grades to 78 with 4 problems       ?case=35 | 92 | 84 | 78-no-line | two | one | none
//   &signed=1  signed in                &mail=fail  the email does not go out       &again=1  keep what this browser opened before
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASES, answer } from './grader_gate_answers.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), at = process.argv.indexOf('--port'), PORT = at < 0 ? 4782 : Number(process.argv[at + 1]);
const ANSWERS = Object.fromEntries(Object.entries(CASES).map(([k, v]) => [k, answer(...v)]));
const STUB = `<script>(function(){
  var q=new URLSearchParams(location.search),A=${JSON.stringify(ANSWERS).replace(/</g, '\\u003c')},S='sb-jjiizicwjldusuteffnb-auth-token',real=window.fetch.bind(window);
  try{if(!q.get('again'))localStorage.removeItem('atshack_grader_open');
    if(q.get('signed'))localStorage.setItem(S,JSON.stringify({access_token:'preview',expires_at:9999999999,user:{email:'dana.whitlock@example.com'}}));else localStorage.removeItem(S)}catch(e){}
  window.fetch=function(u,o){u=String(u&&u.url||u);if(new URL(u,location).origin===location.origin)return real(u,o);
    var post={};try{post=JSON.parse(o.body)}catch(e){}
    var say=function(b,s,ms){return new Promise(function(d){setTimeout(function(){d(new Response(JSON.stringify(b),{status:s||200}))},ms)})};
    if(/health/.test(u))return say({status:'ok'},200,0);
    if(/grader-relay/.test(u))return q.get('mail')==='fail'?say({ok:false},500,900):say({ok:true},200,900);
    if(post.mode==='grade')return say(A[q.get('case')]||A['78'],200,1200);
    return Promise.reject(new TypeError('Failed to fetch'))};
})()</script>`;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const CSP = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob: https://cdnjs.cloudflare.com https://unpkg.com; worker-src 'self' blob: https://cdnjs.cloudflare.com; connect-src 'self' blob: https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline'; form-action 'self'";
createServer(async (q, s) => {
  let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/') || p.endsWith('\\')) p += 'index.html';
  if (p.slice(1) === 'index.html' && !q.url.includes('home')) { s.writeHead(302, { location: '/resume-grader.html' }); s.end(); return; } // the home page: /?home
  if (/(^|[\\/])\./.test(p)) { s.writeHead(404); s.end(); return; }
  try {
    let b = await readFile(join(ROOT, p)); const html = extname(p) === '.html';
    if (html) b = b.toString().replace(/<head>/, '<head>' + STUB);
    s.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store', ...(html ? { 'content-security-policy': CSP } : {}) }); s.end(b);
  } catch { s.writeHead(404); s.end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}/  pid ${process.pid}`));
