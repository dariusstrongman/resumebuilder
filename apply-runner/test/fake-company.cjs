// The fake company server: real HTTPS on this machine for every job site's name. The forms are the ones of the extension's Autopilot tests (world.cjs),
// plus one of its own that can ask for a sign-in, a check, a code or a consent. It counts every application it gets.
const https = require('https'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const world = require('../../extension/tests/apply/world.cjs');   // builds the extension for tests and puts the invented system "Steps" into a copy
const ENGINE = process.env.BUILT, { Company } = world;
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const html = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{margin:0;background:#f4f6fa;font:16px/24px Arial,sans-serif;color:#1b2333}main{max-width:640px;margin:0 auto;padding:22px;background:#fff}label{display:block;margin:14px 0 4px;font-weight:600}input,select{box-sizing:border-box;width:100%;padding:10px;font:inherit}input[type=checkbox]{width:22px;height:22px}button{margin-top:18px;padding:13px 22px;border:0;border-radius:4px;background:#22543d;color:#fff;font:600 16px Arial}.flag{padding:8px 22px;background:#fff3d6;font-size:14px}iframe{border:1px solid #c7cedb;display:block;margin-top:16px}</style></head><body><div class="flag">Test copy. Invented company. Nothing leaves this computer.</div><main>${body}</main></body></html>`;
// as the real form does it: the file goes out when it is attached, long before Submit. And one name that no form needs
const UPLOAD = `<script>document.addEventListener('change', (event) => { const file = event.target.files && event.target.files[0]; if (file) fetch('https://grnhse-prod-jben-us-east-1.s3.amazonaws.com/', { method: 'POST', body: file }).catch(() => {}); }, true); fetch('https://tracker.example/seen').catch(() => {});</script>`;
const CHECK = 'https://newassets.hcaptcha.com/captcha/v1/checkbox?for=';

function form(job, plan) {
  const yesNo = (id, ask) => `<label for="${id}">${ask}</label><select id="${id}" required><option value="">Choose</option><option>Yes</option><option>No</option></select>`;
  return html('Dispatch Coordinator', `<h1>Dispatch Coordinator</h1>${plan.says ? `<p>${esc(plan.says)}</p>` : ''}<div id="root"></div><form data-step="one">
    <label for="n">Full name*</label><input id="n" required><label for="e">Email*</label><input id="e" type="email" required><label for="p">Phone*</label><input id="p" type="tel" required><label for="r">Resume*</label><input id="r" type="file" required>
    ${yesNo('a', 'Are you legally authorized to work in the United States?*')}
    ${plan.ask ? `<label for="x">${esc(plan.ask)}*</label><input id="x" required>` : ''}
    ${plan.pick ? `<label for="s">${esc(plan.pick[0])}*</label><select id="s" required><option value="">Choose</option>${plan.pick[1].map((each) => `<option>${esc(each)}</option>`).join('')}</select>` : ''}
    ${plan.bot ? yesNo('b', 'Did you use a bot or an automated tool to fill in this application?*') : ''}
    ${plan.consent ? `<label><input type="checkbox" id="c" required> ${esc(plan.consent === true ? 'I agree to the privacy policy' : plan.consent)}*</label>` : ''}${plan.extraHtml || ''}
    ${plan.check === 'before' ? `<iframe id="check" title="checkbox" src="${CHECK}${job}" width="300" height="90"></iframe>` : ''}
    <button type="submit" id="final">Submit application</button></form><script>
    const form = document.querySelector('form'), send = async () => {
      const all = [...form.querySelectorAll('input,select')].map((el) => [el.labels[0]?.textContent.trim(), el.type === 'file' ? el.files[0]?.name || '' : el.type === 'checkbox' ? el.checked : el.value]);
      const reply = await fetch('/job/${job}/submit', { method: 'POST', body: JSON.stringify(all) }).then((each) => each.json());
      if (reply.go === 'check') form.insertAdjacentHTML('beforeend', '<iframe id="check" title="checkbox" src="${CHECK}${job}" width="300" height="90"></iframe>');
      else if (reply.go === 'stay') document.getElementById('root').textContent = 'Working';
      else location.href = '/job/${job}/' + (reply.go === 'code' ? 'code' : 'received');
    };
    form.addEventListener('submit', (event) => { event.preventDefault(); send(); });
    addEventListener('message', (event) => { if (event.data !== 'person') return; document.getElementById('check').remove(); if (${JSON.stringify(plan.check === 'after')}) location.href = '/job/${job}/received'; });
    ${plan.script || ''}</script>`);
}

async function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=fake', '-keyout', dir + '/k', '-out', dir + '/c'], { stdio: 'ignore' });
  const company = new Company(), signed = new Set(), log = [];
  company.uploads = [];
  Object.assign(company, { robots: '', passwords: [], codes: [], log, all: {}, onReach: null });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const server = https.createServer({ key: fs.readFileSync(dir + '/k'), cert: fs.readFileSync(dir + '/c') }, async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    const url = new URL(request.url, 'https://' + request.headers.host), say = (text, status = 200, more = {}) => response.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...more }).end(text);
    log.push({ host: url.host, path: url.pathname, method: request.method, agent: request.headers['user-agent'], at: Date.now() });
    if (url.hostname === 'way-out.invalid') return say('fake company server');
    if (url.hostname.endsWith('amazonaws.com')) { if (request.method === 'POST') company.uploads.push({ at: Date.now(), size: body.length }); return say('', 204, { 'Access-Control-Allow-Origin': '*' }); }   // where Greenhouse's form takes a file the moment it is attached
    if (url.pathname === '/robots.txt') return company.robots ? say(company.robots, 200, { 'Content-Type': 'text/plain' }) : say('', 404);
    if (/(hcaptcha\.com|recaptcha\.net)$/.test(url.hostname)) return say('<button style="font:16px Arial;padding:18px" onclick="parent.postMessage(\'person\', \'*\')">I am a person</button>');
    if (url.pathname === '/favicon.ico') return say('', 404);
    const copy = await company.copy?.(url, { method: request.method, body });   // the rebuilt forms of every system, for sample.mjs
    if (copy) return say(copy);
    const its = url.pathname.match(/\/jobs\/(\d+)/)?.[1] || ''; if (SHIFT(its)) company.plan[its] ||= { shape: shifts(SHIFT(its)), wait: 1500 };   // slow to answer, so that somebody can press right after Submit
    const job = url.pathname.match(/\/(?:job|jobs|harborco1|acme)\/([0-9a-f-]+)/)?.[1], plan = { ...company.all, ...company.plan[job] };
    if (request.method === 'GET' && plan.slow) await wait(plan.slow);
    if (plan.status) return say(html('No', '<h1>Too many requests</h1>'), plan.status);
    if (plan.denied) return say(html('No', '<h1>Access denied</h1><p>Automated access from data centers is not allowed.</p>'));
    if (url.hostname === 'steps.example' && plan.one) {
      const cookie = request.headers.cookie || '';
      if (/\/login$/.test(url.pathname)) { const said = new URLSearchParams(body); company.passwords.push(said.get('password')); const id = String(Math.random()).slice(2); signed.add(id); return say('', 303, { Location: '/job/' + job, 'Set-Cookie': `sid=${id}; Path=/; Secure; HttpOnly` }); }
      if (plan.signin && ![...signed].some((id) => cookie.includes('sid=' + id))) return say(html('Sign in', `<h1>Sign in to go on</h1><form method="post" action="/job/${job}/login"><label for="u">Email</label><input id="u" name="email"><label for="w">Password</label><input id="w" name="password" type="password"><button>Sign in</button></form>`));
      if (/\/code$/.test(url.pathname) && request.method === 'POST') { company.codes.push(new URLSearchParams(body).get('code')); return say(html('Done', '<h1>Thank you</h1><p>All done.</p>')); }
      if (/\/code$/.test(url.pathname)) return say(html('One more step', '<h1>Almost there</h1><p>Enter the code we sent to finish.</p><form method="post"><input name="code" aria-label="Code"><button>Confirm</button></form>'));
      if (request.method === 'GET' && !/received$/.test(url.pathname)) return say(form(job, plan));
    }
    if (request.method === 'POST' && company.onReach) await company.onReach(job);
    if (plan.wait && request.method === 'POST') await wait(plan.wait);
    if (plan.turnDown && request.method === 'POST' && /submit$/.test(url.pathname)) { delete company.plan[job].turnDown; return say('{"code":"try-again"}', 422, { 'Content-Type': 'application/json' }); }   // the first post is turned down, the next one counts
    // the forms of the extension's own tests answer through Playwright's "route" there. Here the same code answers real requests
    let answered = false; const had = company.onArrive && request.method === 'POST' ? { ...Object.fromEntries(Object.entries(company.got).map(([job, all]) => [job, all.length])) } : null;
    await company.serve({ request: () => ({ url: () => url.href, method: () => request.method, postData: () => body }), fulfill: async ({ status = 200, contentType, body: text }) => { answered = true; if (/greenhouse/.test(url.hostname) && /html/.test(contentType || '')) text += UPLOAD + (plan.code && !/confirmation/.test(url.pathname) ? codeStep(plan) : '') + (plan.tail || ''); say(text, status, { 'Content-Type': contentType }); } });
    if (had) for (const [job, all] of Object.entries(company.got)) if (all.length > (had[job] || 0)) company.onArrive(job, all.length, all.at(-1));
    if (!answered) say('', 404);
  });
  server.keepAliveTimeout = 5000;
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return Object.assign(company, { port: server.address().port, ENGINE, stop: () => { server.closeAllConnections(); server.close(); } });
}
// Greenhouse's code step: the form stays, eight single boxes come up, and only the right code sends it. plan.code: the right one. codeReload: the page loads anew after a wrong one. codeAgain: it offers a new code. codeHold: the company has it at once, its page moves on only after that many ms. codeSelf: it sends by itself after the last box. codeLost: the line is cut right after the submit, and the page only says that something went wrong
const codeStep = ({ code, codeReload = false, codeAgain = false, codeSlow = 0, codeHold = 0, codeSelf = false, codeLost = false }) => `<script>(() => {
  const boxes = () => [...document.querySelectorAll('[id^="security-input-"]')];
  const show = (error) => { const form = document.querySelector('form'), button = form.querySelector('button[type=submit]'); document.getElementById('email-verification')?.remove();
    button.insertAdjacentHTML('beforebegin', '<fieldset id="email-verification"><legend>Security code</legend><p>A verification code was sent to your email. Enter the 8-character code to confirm you are a human.</p>' + Array.from({ length: 8 }, (_, i) => '<input id="security-input-' + i + '" maxlength="1" aria-label="Security code character ' + (i + 1) + '" style="width:30px;height:36px">').join('') + (error ? '<p class="helper-text--error" id="email-verification-error">' + error + '</p>' : '') + ${JSON.stringify(codeAgain ? '<button type="button" id="resend">Resend code</button>' : '')} + '</fieldset>');
    boxes().forEach((box, i) => box.addEventListener('input', () => { if (box.value) boxes()[i + 1]?.focus(); if (${codeSelf} && i === 7 && box.value) void go(); })); document.getElementById('resend')?.addEventListener('click', () => { window.resent = (window.resent || 0) + 1; }); };
  addEventListener('submit', (event) => { event.preventDefault(); event.stopImmediatePropagation(); void go(); }, true);
  const go = async () => {
    if (!boxes().length) { sessionStorage.truth = JSON.stringify(window.truth()); return setTimeout(show, 400); }
    const said = boxes().map((box) => box.value).join(''); await new Promise((done) => setTimeout(done, 300 + ${codeSlow}));
    if (said !== ${JSON.stringify(code)}) { await new Promise((done) => setTimeout(done, ${codeHold})); if (${codeReload}) { sessionStorage.wrong = '1'; return location.reload(); } return show('The security code is incorrect. Please try again.'); }
    await fetch(location.pathname + '/submit', { method: 'POST', body: sessionStorage.truth }); if (${codeLost}) return show('Something went wrong. Please try again.'); await new Promise((done) => setTimeout(done, ${codeHold})); location.href = location.pathname + '/confirmation'; };
  if (sessionStorage.wrong) addEventListener('load', () => setTimeout(() => show('The security code is incorrect. Please try again.'), 300));
})();</script>`;
// jobs 900000 to 999999 ask the long shift question of a real data center job, the first half in a field of many lines, the rest in a field of one line
const SHIFT_ID = 'question_shift', SHIFT = (job) => /^9\d{5}$/.test(job) ? +job < 950000 ? 'textarea' : 'text' : '';
const shifts = (kind) => { const shape = JSON.parse(fs.readFileSync(path.join(__dirname, '../../extension/tests/apply/sites/greenhouse/shapes.json')))['greenhouse-19']; shape.fields.push({ kind, id: SHIFT_ID, label: 'Please describe your availability for a 24/7 operations environment, including preferred shifts, days available, and any scheduling constraints.', required: true, section: '' }); return shape; };
module.exports = { start, world, ENGINE, SHIFT, SHIFT_ID, shifts };

// on its own, for the load test: node fake-company.cjs   -> prints { port, control, engine }
if (require.main === module) start().then((company) => {
  const control = http.createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    if (request.method === 'POST') { const { plan, all } = JSON.parse(body); Object.assign(company.plan, plan || {}); if (all) company.all = all; }
    response.end(JSON.stringify({ got: Object.fromEntries(Object.entries(company.got).map(([job, list]) => [job, list.length])) }));
  }).listen(0, '127.0.0.1', () => console.log(JSON.stringify({ port: company.port, control: control.address().port, engine: ENGINE })));
});
