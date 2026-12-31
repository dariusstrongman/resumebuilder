// easy.mjs (12-30): the "easy" mark: jobs whose application our own server can probably fill in while asking the person few questions.
// Decided by the application system and by the ADDRESS a person applies at, never by a guess about the employer. The facts are from
// extension/tests/apply/ALL.md and extension/src-apply/switches.json on cloud/apply-all-1230 (read 12-30). A system is in only when all of this holds:
//   its switch "submit" is on, no account, no email step, no check a person must solve, and at most two of three questions were left for the person in its own tests.
// "Probably": those tests are rebuilt forms. None of these systems has taken a real application from us yet.
//   out, with the reason: adp ukg workday successfactors taleo icims (account), oracle apploi (code or link by email), smartrecruiters workable bamboohr
//   careerplug jazzhr (visible check), ashby (hidden score that may refuse), paylocity (77 of 100 left to the person), phenom (over a quarter of its jobs apply
//   elsewhere, and only the addresses we have seen can be filled in), adpmyjobs (switched off)
export const EASY = {
  greenhouse: { at: /^(job-)?boards(\.eu)?\.greenhouse\.io$/, asked: .61 },
  lever: { at: /^jobs(\.eu)?\.lever\.co$/, asked: .63 },
  hireology: { at: /^careers\.hireology\.com$/, asked: .49 },
  dayforce: { at: /^jobs\.dayforcehcm\.com$/, asked: .41 },
  paycor: { at: /^recruitingbypaycor\.com$/, asked: .65 }
};
export function easy(j) {
  try { const u = new URL(j.apply_url || j.url), host = u.hostname; return u.protocol === 'https:' && Object.values(EASY).some((s) => s.at.test(host)); } catch { return false; }
}
/** An easy job that is a GOOD match goes before others, but only before those that are at most a fifth better: a clearly better match is never pushed down. */
export const LIFT = 1.2;
export const lift = (j, s, fit) => (s && s.total >= 3 && s.have / s.total >= .5 && fit >= .8 && easy(j) ? LIFT : 1);
