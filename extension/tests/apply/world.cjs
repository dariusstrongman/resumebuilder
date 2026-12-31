// An invented company with a server that counts every application it gets, and a Chrome that can be killed. Used by auto.test.cjs.
const fs = require('fs'), os = require('os'), path = require('path');
// always built from the source that is here, so an old build can never be what is tested
const BUILD = path.join(__dirname, '../../../extension-build/unpacked-apply-tests');
require('child_process').execFileSync(process.platform === 'win32' ? 'py' : 'python3', [path.join(__dirname, '../../build.py'), '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'] });
// the permission question has its own test (flow.test.cjs). Here the two systems are allowed from the start, in a copy of the build
const COPY = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-build-'));
fs.cpSync(BUILD, COPY, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(COPY + '/manifest.json'));
manifest.host_permissions.push('https://careers.hireology.com/*', 'https://job-boards.greenhouse.io/*', 'https://jobs.lever.co/*', 'https://steps.example/*');
// one invented system with a form of several pages, only in this copy
fs.copyFileSync(path.join(__dirname, 'steps.site.js'), COPY + '/apply/sites/steps.js');
fs.appendFileSync(COPY + '/apply/sites/index.js', "import './steps.js';\n");
fs.appendFileSync(COPY + '/apply/switches.js', 'applySwitches.steps = { autopilot: true };\n');
fs.writeFileSync(COPY + '/manifest.json', JSON.stringify(manifest));
process.env.BUILT = COPY;
const { start, report, sleep } = require('../kit.cjs');
const people = require('./people.cjs');
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apply-key.json')));
const shape = (id, name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'sites', id, 'shapes.json')))[name];
const lists = JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json')));
const bundle = (id) => require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } })
  .outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const code = { greenhouse: bundle('greenhouse'), lever: bundle('lever') };
// more systems, when their files are here. "send" is the button of the rebuilt page; the invented company takes the application after it.
const MORE = {
  hireology: { form: 'hireology-01', host: 'careers.hireology.com', link: (n) => `https://careers.hireology.com/harborco1/${n}/description`, job: /^\/harborco1\/(\d+)\//, send: '[data-qa-id="submit"]', thanks: '/thanks' }
};
for (const id of Object.keys(MORE)) { if (fs.existsSync(path.join(__dirname, 'sites', id, 'render.jsx'))) code[id] = bundle(id); else delete MORE[id]; }
const moreFile = (id) => COPY + `/apply/sites/${id}.js`;
// switched on for the tests only, in the copy: the real file says autopilot: false until a person has seen a real receipt
for (const id of Object.keys(MORE)) fs.writeFileSync(moreFile(id), fs.readFileSync(moreFile(id), 'utf8').replace(/^  autopilot: false,.*$/m, "  autopilot: true, receipt: 'seen',"));
const tell = (id) => `<script>addEventListener('click', (event) => { if (event.target.closest('${MORE[id].send}')) setTimeout(async () => {
  const reply = await fetch(location.pathname + '/submit', { method: 'POST', body: JSON.stringify(window.truth()) }).then((each) => each.json(), () => ({}));
  if (reply.wait) await new Promise((done) => setTimeout(done, reply.wait));
  if (reply.go === 'thanks') location.href = location.pathname + '${MORE[id].thanks}';
  if (reply.go === 'error') location.href = location.pathname + '/oops';
}, 50); }, true)</script>`;
const FORM = { greenhouse: 'greenhouse-19', lever: 'lever-02' };
const css = `body{margin:0;background:#f4f6fa;font:16px/24px Arial,sans-serif;color:#1b2333}main{max-width:720px;margin:0 auto;padding:28px 32px 60px;background:#fff}.flag{padding:10px 32px;background:#fff3d6;font-size:14px;text-align:center}
label,legend,.upload-label,.application-label{display:block;margin:18px 0 6px;font-weight:600}input[type=text],input[type=tel],input[type=email],textarea{box-sizing:border-box;width:100%;padding:9px 10px;border:1px solid #c7cedb;border-radius:4px;font:inherit}
.select__input-container input{width:auto;border:0;padding:0}ul{list-style:none;padding:0}fieldset{border:0;padding:0;margin:0}.checkbox__wrapper{display:flex;gap:8px}.checkbox__wrapper label{margin:0;font-weight:400}
button.btn,button.postings-btn{margin-top:20px;padding:12px 22px;border:0;border-radius:4px;background:#22543d;color:#fff;font:600 16px Arial}.button-container button{margin:0;background:#e5e9f0;color:#1b2333}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}`;
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>
<div class="flag">Test copy of an application form. Invented company, invented person. Nothing leaves this computer.</div><main>${body}</main></body></html>`;

// contact -> questions (same page) -> more (a new load) -> review -> sent
const steps = (url, plan) => {
  const at = url.searchParams.get('step') || 'contact';
  const parts = {
    contact: '<label for="n">Full name*</label><input id="n" name="name" required><label for="e">Email*</label><input id="e" type="email" required><label for="p">Phone*</label><input id="p" type="tel" required><label for="r">Resume*</label><input id="r" type="file" required>',
    questions: '<label for="a">Are you legally authorized to work in the United States?*</label><select id="a" required><option value="">Choose</option><option>Yes</option><option>No</option></select><label for="s">Do you now or will you in the future require sponsorship?*</label><select id="s" required><option value="">Choose</option><option>Yes</option><option>No</option></select>' + (plan.extra ? '<label for="x">What is your favorite forklift?*</label><input id="x" required>' : ''),
    more: '<label for="l">LinkedIn profile</label><input id="l"><label for="w">Website</label><input id="w">',
    review: '<p>Please check your application.</p>'
  };
  return page('Steps', `<h1>Dispatch Coordinator</h1><div id="root"></div><script>
    const parts = ${JSON.stringify(parts)}, order = ['contact', 'questions', 'more', 'review'], plan = ${JSON.stringify(plan)};
    const show = (step) => {
      document.getElementById('root').innerHTML = '<form data-step="' + step + '">' + parts[step] + (step === 'review' ? '<button type="submit" id="final">Submit application</button>' : '<button type="button" id="next">Save and continue</button>') + '</form>';
      const form = document.querySelector('form');
      form.addEventListener('submit', async (event) => { event.preventDefault(); const reply = await fetch(location.pathname + '/submit', { method: 'POST', body: sessionStorage.all || '[]' }).then((each) => each.json()); location.href = location.pathname + (reply.go === 'code' ? '/code' : '/received'); });
      const next = document.getElementById('next');
      if (next) next.addEventListener('click', () => {
        const all = JSON.parse(sessionStorage.all || '[]');
        for (const el of form.querySelectorAll('input,select')) all.push([el.labels[0].textContent, el.type === 'file' ? el.files[0]?.name || '' : el.value]);
        if (plan.refuse === step) { form.insertAdjacentHTML('beforeend', '<p class="error">Please check this answer.</p>'); return; }
        sessionStorage.all = JSON.stringify(all);
        const to = order[order.indexOf(step) + 1];
        if (plan.early === step) return fetch(location.pathname + '/submit', { method: 'POST', body: sessionStorage.all }).then(() => { location.href = location.pathname + (plan.lost ? '/lost' : '/received'); });   // a "Next" that sends
        if (plan.elsewhere && to === 'more') { location.href = '/job/' + plan.elsewhere; return; }   // the page goes on with another job
        if (to === 'more') location.search = '?step=more'; else setTimeout(show, 400, to);
      });
    };
    show(${JSON.stringify(at)});</script>`);
};

class Company {
  constructor() { this.got = {}; this.plan = {}; this.onPost = null; }
  count(job) { return this.got[job]?.length || 0; }
  async serve(route) {
    const url = new URL(route.request().url()), more = Object.keys(MORE).find((id) => MORE[id].host === url.hostname), site = more || (/lever/.test(url.hostname) ? 'lever' : 'greenhouse');
    const job = more ? url.pathname.match(MORE[more].job)?.[1] : url.pathname.match(/jobs?\/(\d+)|\/([0-9a-f-]{36})/)?.slice(1).find(Boolean), plan = this.plan[job] || {};
    if (route.request().method() === 'POST') {
      (this.got[job] ||= []).push(JSON.parse(route.request().postData()));
      if (this.onPost) { const act = this.onPost; this.onPost = null; await act(); }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ go: plan.go || 'thanks', wait: plan.wait || 0 }) }).catch(() => {});
    }
    const html = (body, status = 200) => route.fulfill({ status, contentType: 'text/html; charset=utf-8', body }).catch(() => {});
    if (/\/(confirmation|thanks)$/.test(url.pathname)) return html(page('Thank you for applying', plan.thanks || (/greenhouse/.test(url.hostname) ? require('./thanks.cjs').greenhouse : /lever/.test(url.hostname) ? require('./thanks.cjs').lever : '') || '<h1>Thank you for applying!</h1><p>Your application has been received by Harbor Co. We will be in touch.</p>'));
    if (/oops$/.test(url.pathname)) return html(page('Error', '<h1>Something went wrong</h1><p>Please try again later. Thank you for applying.</p>'), 500);
    if (plan.freeze) return html(page('Frozen', '<h1>Dispatch Coordinator</h1><script>addEventListener("load", () => setTimeout(() => { for (;;); }, 50))</script>'));
    if (plan.closed) return html(page('Closed', '<h1>The job you are looking for is no longer open.</h1>'));
    if (more) return html(page('Dispatch Coordinator', `<h1>Dispatch Coordinator</h1><div id="root"></div>${tell(more)}<script>window.__form=${JSON.stringify({ shape: plan.shape || shape(more, MORE[more].form), lists }).replace(/</g, '\\u003c')}</script><script>${code[more]}</script>`));
    if (url.hostname === 'steps.example') {
      if (/received$/.test(url.pathname)) return html(page('Received', '<h1>We received your application</h1><p>Harbor Co will be in touch.</p>'));
      if (/lost$/.test(url.pathname)) return html(page('Harbor Co', '<h1>Harbor Co</h1><p>We move things.</p>'));
      if (/code$/.test(url.pathname)) return html(page('One more step', '<h1>Almost there</h1><p>Enter the code we sent to finish.</p><input>'));
      return html(steps(url, plan));
    }
    const thanks = plan.thanksUrl || (site === 'lever' ? url.pathname.replace(/\/apply$/, '/thanks') : url.pathname + '/confirmation');
    const form = JSON.stringify({ shape: plan.shape || shape(site, FORM[site]), lists, receiver: true, thanks }).replace(/</g, '\\u003c');
    return html(page('Dispatch Coordinator', `<h1>Dispatch Coordinator</h1><p>Harbor Co, Tacoma, WA</p><div id="root"></div><script>window.__form=${form}</script><script>${code[site]}</script>`));
  }
}

const uuid = (n) => `${String(n).padStart(8, '0')}-2222-4333-8444-555555555555`;
const ANSWERS = {
  greenhouse: [{ ask: 'Legal First Name', answer: 'Robin' }, { ask: 'Legal Last Name', answer: 'Vale' },
    { ask: 'Do you now, or will you in the future, require Harbor Co sponsorship for employment-based immigration status (e.g. H-1B or other status) in order to work for Harbor Co?', answer: 'No' }],   // not on the checked list, so the person answers it
  consent: [   // for greenhouse-03, which ends with a consent box
    { ask: 'Why do you want to work at Harbor Co?', answer: 'You keep small shops stocked on time, and routing vans well is what I have done for the last five years.' },
    { ask: 'Describe the last piece of code, config, or IaC you personally wrote or debugged in the last 30-60 days. What was it, why did you pick it up yourself instead of delegating, and what was your actual approach?',
      answer: 'A route sheet formula in Excel that dropped the last stop. I found the wrong range, fixed it and checked it against two days of routes.' },
    { ask: 'Are you currently located in the US?', answer: 'Yes' },
    { ask: 'Are you legally authorized to work in the United States for our Company?', answer: 'Yes' },
    { ask: 'Are you currently based in or willing to relocate to the Bay Area for this position?', answer: 'Yes' }
  ],
  lever: [{ ask: 'Where did you first hear about this job?', answer: 'Indeed' }, { ask: 'Where do you currently live?', answer: 'Tacoma, WA' }, { ask: 'What are your salary expectations for this position?', answer: '$60,000 a year' }]
};
for (const field of shape('lever', FORM.lever).fields) {
  if (field.required && field.kind === 'radio' && !/authori|sponsor|petition/i.test(field.label)) ANSWERS.lever.push({ ask: field.label, answer: field.options[0][0] });
}
for (const field of shape('lever', FORM.lever).fields) if (/petition/.test(field.label)) ANSWERS.lever.push({ ask: field.label, answer: 'No' });   // worded for the person, so the person answers it
const link = (site, n) => MORE[site] ? MORE[site].link(n) : site === 'steps' ? `https://steps.example/job/${n}` : site === 'lever' ? `https://jobs.lever.co/acme/${uuid(n)}` : `https://job-boards.greenhouse.io/acme/jobs/${n}`;
const application = (site, n, more = {}) => ({
  id: uuid(n), url: link(site, n), title: 'Dispatch Coordinator', company: 'Harbor Co ' + n, resume: people.robin.resume, resumeText: people.robin.text, letter: people.robin.letter, answers: ANSWERS[site] || [], approvedAt: Date.now(), country: 'US', place: 'Tacoma, WA', match: 88, ...more
});
const ask = (tab, message) => tab.evaluate(([to, what]) => new Promise((done) => { setTimeout(done, 15000, 'no answer in 15 s'); chrome.runtime.sendMessage(to, { v: 1, ...what }, (answer) => done(answer ?? 'refused: ' + chrome.runtime.lastError?.message)); }), [EXT, message]);
const FACTS = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no', gender: 'decline', race: 'decline', veteran: 'decline', disability: 'decline', hispanic: 'decline' };

class World {
  constructor(company) { this.company = company; this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-')); }
  async open({ on = true, video } = {}) {
    this.kit = await start({ headless: !video, size: [1280, 900], profile: this.profile });
    await this.kit.context.route((url) => /^(job-boards\.greenhouse\.io|jobs\.lever\.co|steps\.example|careers\.hireology\.com)$/.test(url.hostname), (route) => this.company.serve(route));
    this.dash = await this.kit.open('https://www.atshack.com/account.html');
    if (on) await this.store((facts) => chrome.storage.local.get('auto').then(({ auto = {} }) => chrome.storage.local.set({ auto: { ...auto, on: true, facts } })), FACTS);
    return this;
  }
  store(work, input) { return this.kit.worker().evaluate(work, input); }
  begin(...applications) { return ask(this.dash, { type: 'auto.start', applications }); }
  status() { return ask(this.dash, { type: 'auto.status' }); }
  async until(test, ms = 60000) { const end = Date.now() + ms; let now; do { now = await this.status().catch(() => null); if (now?.jobs && test(now)) return now; await sleep(300); } while (Date.now() < end); return now; }
  settled(i = 0, ms = 60000) { return this.until((now) => now.jobs[i] && !['waiting', 'working'].includes(now.jobs[i].state), ms).then((now) => now?.jobs?.[i] || {}); }
  async kill() {   // as when the power goes: no goodbye
    const { processInfo } = await this.kit.cdp.send('SystemInfo.getProcessInfo');
    process.kill(processInfo.find((each) => each.type === 'browser').id, 'SIGKILL');
    await sleep(1500);
    for (const lock of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) fs.rmSync(path.join(this.profile, lock), { force: true });
  }
  async stopWorker() {
    const { targetInfos } = await this.kit.cdp.send('Target.getTargets', { filter: [{}] });
    for (const each of targetInfos.filter((one) => one.type === 'service_worker')) await this.kit.cdp.send('Target.closeTarget', { targetId: each.targetId }).catch(() => {});
  }
  runPage() { return this.kit.context.pages().filter((each) => /greenhouse|lever|steps|hireology/.test(each.url())).at(-1); }
  shut() { return this.kit.stop().catch(() => {}); }
}
module.exports = { MORE, Company, World, application, uuid, link, ask, shape, FORM, ANSWERS, people, report, sleep };
