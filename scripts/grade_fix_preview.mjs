/* grade_fix_preview.mjs (12-28): try the "one line fixed" grade result on this computer.
     node scripts/grade_fix_preview.mjs --api <atshack-api folder> [--port 8836] [--cap 30]          then open http://localhost:8836/__preview
     node scripts/grade_fix_preview.mjs --api <...> --run [ids,comma] --out answers.json   grade the fictional resumes once each
   The api folder holds a copy of the live grade branch and the model helper (both kept out of this public repo). Env ANTHROPIC_API_KEY, never printed.
   A pasted resume is graded for real by Claude Haiku, a stand-in for the live grader's model (CAP model calls, two per grade; the text is never written or logged).
   Email, leads, payment and analytics are answered here: the pages may only call this server (connect-src 'self'). */
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, extname, dirname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GradeFix = createRequire(import.meta.url)('./grade_fix.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = Number(arg('port', 8836)), HOST = arg('host', '127.0.0.1'), CAP = Number(arg('cap', 30)), API = arg('api'), MODEL = 'claude-haiku-5-5';
const BRANCH = join(API, 'vendor/grader/grade_branch.js');
const AsyncFunction = (async () => {}).constructor;

export async function gradeText(resume, { branch, patched = true, model: ask, log } = {}) {
  const src = readFileSync(branch, 'utf8').replace(/\r\n/g, '\n');
  const lib = log ? { ...GradeFix, choose: (r, o) => { log.push({ raw: o }); return GradeFix.choose(r, o, log); } } : GradeFix;
  const run = new AsyncFunction('mode', 'body', 'gptMini', '$getWorkflowStaticData', '$', 'GradeFix', patched ? GradeFix.patchBranch(src) : src);
  const out = await run.call({}, 'grade', { resume }, ask, () => ({}), () => ({ first: () => ({ json: { headers: {} } }) }), lib);
  return out[0].json;
}
// Claude Haiku through atshack-api's own helper. NOT the live grader's model: that is gpt-6-luna, and no key for it is used here.
const { anthropicPost, text } = await import(pathToFileURL(join(resolve(API), 'engine/adapters.mjs')).href);
const usage = () => ({ calls: 0, input_tokens: 0, output_tokens: 0, model_cost_usd: 0 });
export function model(meter = usage()) {
  const post = anthropicPost(process.env, meter);
  return async (system, user) => text(await post({ model: MODEL, max_tokens: 2048, system, messages: [{ role: 'user', content: user }], output_config: { effort: 'low' } }, Date.now() + 60000));
}
const samples = () => JSON.parse(readFileSync(join(ROOT, 'scripts/grade_fix_samples.json'), 'utf8'))
  .concat(JSON.parse(readFileSync(join(process.env.ATSHACK_SAMPLES || join(ROOT, '../../_tools/atshack_samples'), 'engine-1229/in.json'), 'utf8')).map((r) => ({ id: r.id, note: r.name, resume: r.resume })));

if (process.argv.includes('--run')) {
  const want = (arg('run', '') || '').split(',').filter((x) => x && !x.startsWith('--'));
  const patched = !process.argv.includes('--old'), fixOnly = process.argv.includes('--fix-only');
  const list = samples().filter((s) => !want.length || want.includes(s.id));
  const out = await Promise.all(list.map(async (s) => {
    const meter = usage(), log = [], t = Date.now();
    try {
      if (fixOnly) {   // only the small second call, to look at rewrites
        const ask = GradeFix.promptFor(s.resume), raw = ask && await model(meter)(GradeFix.SYSTEM, ask);
        return { id: s.id, ms: Date.now() - t, meter, called: !!ask, raw, refused: log, answer: { fix: ask ? GradeFix.choose(s.resume, raw, log) : null } };
      }
      const answer = await gradeText(s.resume, { branch: BRANCH, patched, model: model(meter), log });
      return { id: s.id, ms: Date.now() - t, meter, refused: log, answer };
    } catch (e) { return { id: s.id, error: e.message }; }
  }));
  writeFileSync(arg('out'), JSON.stringify(out, null, 1));
  console.log(out.length + ' graded, ' + out.filter((o) => o.answer?.fix).length + ' with a fix');
  process.exit(0);
}

// ---------- the server
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
const CDN = 'https://cdnjs.cloudflare.com https://unpkg.com https://cdn.jsdelivr.net';
const CSP = `default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: ${CDN}; worker-src 'self' blob: ${CDN}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; form-action 'self'`;
const EXAMPLES = [['weak', 'Weak resume'], ['middle', 'Middle resume'], ['good', '80 or more, with a weak line'], ['good-nofix', '80 or more, no weak line'], ['strong', '90 or more, no weak line'], ['nofix', 'Under 80, no line to fix'], ['terrible', 'Terrible resume'], ['long', 'Very long line'], ['posting', 'A job posting pasted by mistake'], ['old', 'Old answer without the new field'], ['weak&sent=1', 'Email sent']];

// Runs first on every page: outside calls go to this server or get a made-up "ok".
const SHIM = `<script>(function(){
  window.__events=[];window.__sent=[];window.dataLayer=[];
  dataLayer.push=function(a){if(a&&a[0]==='event')window.__events.push([a[1],a[2]||{}]);return Array.prototype.push.apply(this,arguments)};
  window.gtag=function(){dataLayer.push(arguments)};
  navigator.sendBeacon=function(){return true};
  var real=window.fetch.bind(window),J=function(o){return new Response(JSON.stringify(o),{status:200,headers:{'Content-Type':'application/json'}})};
  window.fetch=function(u,o){
    var url=new URL(typeof u==='string'?u:(u.url||String(u)),location.href);
    if(url.origin===location.origin)return real(u,o);
    var b={};try{b=JSON.parse((o&&o.body)||'{}')}catch(e){}
    if(b.mode==='grade')return real('/__grade',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resume:b.resume}),signal:o&&o.signal});
    if(b.mode==='grade-email'){window.__sent.push(b)}
    if(b.mode==='grade-email')return new Promise(function(r){setTimeout(function(){r(J({ok:true}))},500)});
    if(b.mode==='tailor'){alert('Preview: this is where the $1 payment opens. Nothing is charged or sent here.');return Promise.resolve(J({error:'Preview: payment is switched off here.'}))}
    return Promise.resolve(J({ok:true,status:'ok'}));
  };
  var q=new URLSearchParams(location.search),ex=q.get('example');
  if(ex)addEventListener('load',function(){real('/__example/'+ex).then(function(r){return r.json()}).then(function(d){
    window._graderResumeText=d.resume;window._graderResumeFile=null;
    if(d.answer.error){switchGraderTab('paste');document.getElementById('graderResumeText').value=d.resume;showGraderRefusal(d.answer);document.getElementById('grader').scrollIntoView();return}
    document.getElementById('graderInput').style.display='none';renderGraderResult(d.answer);
    if(q.get('sent')){if(window.ATSEmail)go();else{var s=document.createElement('script');s.src='/assets/email-check.js';s.onload=go;document.head.appendChild(s)}}
    function go(){document.getElementById('graderEmailInput').value='jordan@example.com';sendGraderReport()}
  })});
})();</script>`;

let used = 0;
const exampleAnswers = () => JSON.parse(readFileSync(join(ROOT, 'scripts/grade_fix_examples.json'), 'utf8'));
function previewPage() {
  const rows = EXAMPLES.map(([q, label]) => `<li><b>${label}</b><a href="/resume-grader.html?example=${q}">Grader page</a><a href="/?example=${q}">Home page</a></li>`).join('');
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Grade fix preview</title>
<style>body{font:17px/1.5 system-ui,sans-serif;color:#0B1F3A;max-width:720px;margin:40px auto;padding:0 20px}h1{font-size:30px;line-height:1.2}a{color:#0B1F3A;font-weight:600}.go{display:inline-block;background:#FFB547;padding:14px 20px;border-radius:12px;text-decoration:none}ul{list-style:none;padding:0}li{display:flex;flex-wrap:wrap;gap:6px 18px;padding:12px 0;border-top:1px solid #D9DFEA}li b{flex:1 1 260px}</style>
<h1>Free grade with one line fixed</h1><p>Paste or upload any resume and grade it for real. ${Math.floor((CAP - used) / 2)} real grades left. The text is not saved.</p>
<p><a class="go" href="/resume-grader.html">Grade a resume</a></p><h2>Ready examples</h2><p>Made-up people. Real answers from the live grader's model, run on a test copy.</p><ul>${rows}</ul>
<p>Email, payment and analytics are switched off here.</p></html>`;
}
const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP }); res.end(body); };
const json = (res, o, code = 200) => send(res, code, 'application/json', JSON.stringify(o));

http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/__preview') return send(res, 200, TYPES['.html'], previewPage());
    if (path.startsWith('/__example/')) { const e = exampleAnswers()[path.slice(11)]; return e ? json(res, e) : json(res, { error: 'unknown' }, 404); }
    if (path === '/__grade' && req.method === 'POST') {
      // only pages served here may spend a grade
      if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return json(res, { error: 'no' }, 403);
      let raw = '';
      for await (const c of req) { raw += c; if (raw.length > 400000) return json(res, { error: 'Too long.' }); }
      if (used + 2 > CAP) return json(res, { error: 'This preview has used its ' + CAP + ' model calls.' });
      try { return json(res, await gradeText(String(JSON.parse(raw).resume || ''), { branch: BRANCH, model: (sys, user) => { used++; return model()(sys, user); } })); }
      catch (e) { console.log('grade failed: ' + e.name); return json(res, { error: 'Grading failed. Try again in a moment.' }); }
    }
    let file = resolve(ROOT, '.' + path);
    if (file !== ROOT && !file.startsWith(ROOT + sep) || /[\\/]\.(?!well-known)/.test(file.slice(ROOT.length))) return send(res, 403, 'text/plain', 'no');
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
    if (!existsSync(file)) return send(res, 404, 'text/plain', 'not found');
    const ext = extname(file).toLowerCase();
    let body = readFileSync(file);
    if (ext === '.html') body = body.toString('utf8').replace(/<head[^>]*>/i, (m) => m + SHIM);
    send(res, 200, TYPES[ext] || 'application/octet-stream', body);
  } catch (e) { send(res, 500, 'text/plain', 'error'); }
}).listen(PORT, HOST, () => console.log(`http://localhost:${PORT}/__preview`));
