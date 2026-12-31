// Copy into apply-runner/test/ of a checkout of cloud/apply-line-2-1230 and run it with node. Only the invented company is used.
import { ANN, BEN, dash } from './dash-kit.mjs'; import { sleep, until, uuid, FACTS } from './kit.mjs'; import { CONSENT } from '../src/apply-sends.mjs';
const w = await dash({ slots: 2 }); const show = (l, v) => console.log(l, JSON.stringify(v));
try {
  const on = await w.call(ANN,'PUT','consent',{all:true,version:CONSENT.version,words:CONSENT.words});
  const off = await w.call(ANN,'DELETE','consent'); const now = (await w.call(ANN,'GET','jobs')).consent;
  await w.apply(ANN, 780001, { consent: w.consent(780001, { kind: 'all' }) }); let r = await w.over(780001);
  show('1 setting off, then an older page posts consent kind all', { on, off, all: now.all, step: r.step, code: r.code, company: w.company.count(780001) });
  await w.apply(BEN, 780002, { consent: w.consent(780002, { kind: 'all' }) }); r = await w.over(780002);
  show('2 never switched on, consent kind all', { step: r.step, company: w.company.count(780002) });
  // private answers saved by their question, then everything private emptied in the setup
  await w.call(ANN,'PUT','me',{ me:{ profile:{}, facts:{ gender:'woman', race:'black', orientation:'gay' }, picked:true } }); await w.call(ANN,'PUT','answers',{ answers:['Gender','Are you male or female?','How do you identify?','Are you Black or African American?'].map((ask)=>({ ask, answer:'x', options:[], kind:'text' })) });
  await w.call(ANN,'PUT','me',{ me:{ profile:{}, facts:{}, picked:true } }); show('2b still saved after emptying', (await w.call(ANN,'GET','answers')).answers.map((x)=>x.ask));
  await w.call(ANN,'PUT','me',{ me:{ profile:{}, facts:{ ...FACTS } , picked:true } });
  // stop then again twice at once
  w.runner.restUntil = Date.now()+3000; await w.apply(ANN, 780003, { consent: w.consent(780003) }); await w.call(ANN,'DELETE',`jobs/${uuid(780003)}/consent`); await w.over(780003);
  const two = await Promise.all([1,2,3].map(()=>w.call(ANN,'POST',`jobs/${uuid(780003)}/again`,{}))); r = await w.over(780003); const s = await Promise.all([w.send(ANN,780003),w.send(ANN,780003),w.send(ANN,780003)]); r = await w.over(780003);
  show('3 again x3, send x3', { two: two.map(x=>x.ok), s: s.map(x=>[x.ok,x.reason]), step: r.step, company: w.company.count(780003) });
  // consent back for another person's job
  w.runner.restUntil = Date.now()+3000; await w.apply(ANN, 780004, { consent: w.consent(780004) }); const foreign = await w.call(BEN,'DELETE',`jobs/${uuid(780004)}/consent`), foreign2 = await w.call(BEN,'POST',`jobs/${uuid(780004)}/answer`,{ask:'x',answer:''}); await w.call(BEN,'DELETE','consent'); r = await w.over(780004);
  show('4 other person takes it back', { foreign: foreign.status, foreign2: foreign2.status, step: r.step, company: w.company.count(780004) });
  // Send, then stop, then again: still once
  await w.apply(ANN, 780005); await w.over(780005); await w.send(ANN,780005); await w.kill(); r = await w.over(780005); await sleep(1500);
  show('5 send then server killed', { step: r.step, code: r.code, why: r.why, company: w.company.count(780005) });
  // emptied after their Send, before it is typed
  w.store.run('delete from claims'); await w.call(ANN,'PUT','me',{ me:{ profile:{}, facts:{...FACTS, gender:'woman'}, picked:true } });
  await w.apply(ANN, 780006, {}, { facts:{...FACTS, gender:'woman'}, picked:true }); await w.over(780006); w.runner.restUntil = Date.now()+3000; await w.send(ANN,780006); await sleep(30); await w.call(ANN,'PUT','me',{ me:{ profile:{}, facts:{...FACTS}, picked:true } }); r = await w.over(780006);
  const c = await w.call(ANN,'GET',`jobs/${uuid(780006)}/copy`);
  show('6 emptied after Send, before it went', { step: r.step, code: r.code, why: r.why, gender: (c.answers||[]).filter(([a])=>/gender/i.test(a)), n: w.company.count(780006) });
  show('errors', w.errors);
} finally { await w.shut(); } process.exit();
