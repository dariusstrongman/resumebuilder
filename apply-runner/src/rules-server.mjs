// What is different when a server applies and not the person's own Chrome.

// Said in every request. No disguise: navigator.webdriver stays true, the headless browser's own name stays in, no other country, no other clock.
export const AGENT = 'AtshackApplyRunner/0.1 (fills in applications for a person who asked for it; +https://www.atshack.com)';
export const ROBOT = 'atshackapplyrunner';

export const UNSENT = 'Your application was not submitted. The company may already have your resume file.';
export const WHY = {
  'chrome-only': 'This site does not take applications from our servers. Finish it in Chrome with our extension.',
  'server-off': 'We do not send on this system from our servers. Finish it in Chrome with our extension.',
  honest: 'The form asks if a program filled this in. From our servers the true answer is yes. Change that answer, or finish this one yourself.',
  cut: 'We were cut off while this one was being sent. Check your email. We will not send it again.',
  stuck: 'The page did not work with us twice. Please finish this one yourself.',
  stopped: 'You stopped this one before it was sent.',
  askfirst: 'You want to look before it is sent, so we stopped. Nothing was sent. Start again, and we show you everything first.',
  laneoff: 'Sending without asking you is switched off right now, so we stopped. Nothing was sent. Start again, and we show you everything first.',
  'rules-off': 'Autopilot is off, so this one was not sent.',
  'rules-day': 'Autopilot has sent its most for today, so this one was not sent.',
  nobody: 'We pressed Submit, and the page then asked for something only you can do. Nobody answered in time. Check your email. We will not press again.',
  nocode: 'Not sent. The code was not entered in time, so the company does not have your application.',
  newcode: 'The company is asked for a new code.',
  byhand: 'You pressed Submit yourself, and we saw no confirmation. Check your email. We will not send it again.',
  question: 'Something on this form is yours to answer.',
  look: 'You pressed Submit. We see no confirmation yet. Look at the page.',
  turned: 'We pressed "Next" and then lost the page. It may have been sent. Check your email. We will not open it again.',
  early: 'The company\'s page said thank you before we pressed Submit. It may have been sent. Check your email. We will not open it again.',
  once: 'This form can only be opened once by us, and it still needs something from you. Finish it in Chrome with our extension.',
  review: 'Everything is filled in. Look at it and press Send.',
  'at-review': 'Everything is filled in, up to the review page. We do not send on this system yet, so nothing was sent.',
  twin: 'The same job is already open in another application of yours. We only go on with that one.',
  late: 'The time for this page ran out before it was finished. Nothing was sent. Your answers are kept.',
  resume: 'We did not find the place for the resume on this form. Please finish this one yourself.',
  off: 'Sending is stopped for everybody right now. Nothing was sent.',
  broken: 'We could not read this one any more. Start it again from your job list.',
  sign: 'Something on this form is only yours to sign or agree to. Do it on the page, then press Submit there yourself.',
  signin: 'The page asks you to sign in.', code: 'The page asks for a code. It is in your email or on your phone.', captcha: 'The page asks if you are a person.',
  employer: 'Your application is in, but it only counts after you enter the employer\'s code.'
};

// The site says no to us. The first time is enough, and we never try to get around it
export const refusedStatus = (status) => [401, 403, 407, 429, 451].includes(status);
const REFUSED = /access (is |has been )?(denied|blocked)|(automated|robotic|non-human) (access|traffic|queries|requests|activity|submissions?)|unusual (traffic|activity)|\b(ro)?bots? (are|is) not (allowed|permitted)|request (was |has been )?blocked|you have been blocked|too many requests|data ?cent(er|re) (ip|address)/i;
export const refusedWords = (text) => REFUSED.test(String(text).slice(0, 3000));

// robots.txt: rules for our own name, otherwise the ones for everybody. The longest rule that fits counts, as in RFC 9309
export function robotsAllow(text, link) {
  const { pathname, search } = new URL(link), groups = [];
  let open = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const [, name, value] = raw.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i) || [];
    if (!name) continue;
    if (/^user-agent$/i.test(name)) { if (!open || open.rules.length) groups.push(open = { names: [], rules: [] }); open.names.push(value.toLowerCase()); }
    else if (open && /^(dis)?allow$/i.test(name)) open.rules.push([/^allow$/i.test(name), value]);
  }
  const ours = groups.filter((group) => group.names.some((name) => name !== '*' && name && ROBOT.startsWith(name.split('/')[0])));
  const rules = (ours.length ? ours : groups.filter((group) => group.names.includes('*'))).flatMap((group) => group.rules).filter(([, value]) => value);
  let best = [-1, true];
  for (const [yes, value] of rules) {
    const test = new RegExp('^' + value.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (test.test(pathname + search) && (value.length > best[0] || value.length === best[0] && yes)) best = [value.length, yes];
  }
  return best[1];
}

// "Did a program fill this in?" is the person's question, and from here only one answer is true
const TOOL = /\b(ro)?bots?\b|\bautomat(ed|ion|ic|ically)\b|\bscripts?\b|\ba\.?i\.?\b|artificial intelligence|chatgpt|third[- ]party (tool|service)/i, ABOUT = /appl(y|ying|ication)|fill(ed|ing)?\b|complet|submi|this form|are you/i;
const ALONE = /personally (completed|filled|prepared|submitted)|completed (this|the) (form|application) (myself|yourself|personally)|are you (a )?(human|person)\b/i;
export const asksAboutUs = (ask) => ALONE.test(ask) || TOOL.test(ask) && ABOUT.test(ask) && /\?|\b(did|do|have|has|was|were|are|i)\b/i.test(ask) && !/experience|years|build|develop|familiar|skill|proficien/i.test(ask);
export const untrue = (plan) => plan.find(([ask, value]) => asksAboutUs(ask) && (ALONE.test(ask) ? !/^\s*no\b/i.test(value) : /^\s*(no\b|none|never|i did not|not )/i.test(value)))?.[0] || '';
