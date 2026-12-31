> **Everything is put together on `cloud/apply-all-1230`.** One engine, one question matcher, one switch per system. The state of every system: `tests/apply/ALL.md`. Start new work from there.
>
> **Everybody who opens real pages: stop for good at the first "too many requests" (429), block or bot check on a site.** No waiting and trying again.

# Add one application system

One system is one file, plus one test folder. You don't edit anything another system uses.

| Yours | What |
|---|---|
| `src-apply/apply/sites/<id>.js` | what is special on this system |
| `tests/apply/sites/<id>/` | rebuilt forms, the answer key, the score |

Need a change in `fill.js`, `person.js`, `worker.js` or `panel.js`? Write down what and why, and hand it to the owner of the engine. Don't edit them on your branch: six systems are being built at once.

`extension/src` is the normal extension. Leave it alone. Try your work with `py extension/build.py --apply` (python3 on Linux). It writes `extension-build/unpacked-apply` and adds your `origins` to what Chrome may ask for.

**Every system has a switch** in `src-apply/switches.json`: `submit` (the person sends), `autopilot` and `why`. The build stops when one is missing. A system that is off is not in the build at all, and Chrome is never asked for its sites. `submit` goes on only with zero wrong answers in the system's own tests, Autopilot only when the owner says so. `build.py --apply --tests` switches everything on, for the tests only, in a folder of its own. After a change of the switches or of `origins`: `build.py --apply --permissions` writes `PERMISSIONS.md`.

## The rules

1. **An empty field is fine, a wrong one is not.** The target is zero wrong. In doubt, leave it.
2. **Your file never sends a form, never clicks a button or link, never presses a key.** The build refuses `.click(`, `.submit(` and Enter. `submit()` and `next()` only point at a button. The engine decides if it is used, and only Autopilot ever does.
3. **Never read, fill or store a password or a code.** Sign-in, sign-up, emailed codes and bot checks belong to the person. `stop()` says one is showing, and the engine waits.
4. **Real pages are for looking only.** Open ordinary public pages one at a time, slowly, signed out. Type nothing, create no account, send nothing. The first block or bot check ends that site: write it down and don't go around it.
5. **All people and all answers in the tests are invented. This repository is public:** no real person's data, no keys, no local paths, no copied company text beyond the questions themselves. Replace company names with "Harbor Co".
6. Check what the system's own terms say about automatic sending, and write it with the source at the top of your file. If they clearly forbid it, set `autopilot: false`.

## The file

```js
(globalThis.applySites ||= {}).acme = {
  id: 'acme', name: 'Acme Hire',
  origins: ['https://*.acmehire.example/*'],      // one line. What Chrome asks the person to allow, as narrow as it can be
  host: /(^|\.)acmehire\.example$/,
  open: (url) => '',                              // the job's link -> the page with the form, or '' if this is not a job here
  key: (url) => '',                               // the job's own number in the address. A resume only goes on the page with the same number
  form: () => document.querySelector('form'),     // the box with the fields, or null while it is not there
  submit: (form) => null,                         // the final send button
  received: (text) => '',                         // the page's own words when it says "we got it", otherwise ''. text = what a person can read there
  stop: () => null,                               // 'signin', 'code' or 'captcha' while one is showing
};
```

Everything below is optional. Leave it out and the engine's own way is used.

| Part | When you need it |
|---|---|
| `step()` | a form of several pages: a short name for the page showing now. When it changes, the new page is filled in |
| `next(form)` | the "Next" or "Save and continue" button. Never the final one |
| `done(form)` | true when this page has no open required field and shows no error |
| `autopilot: false` | "You submit" only: the terms forbid sending by itself, a bot check stands on every form, or every form ends with something only a person can sign |
| `receipt` | `'seen'` (a person has seen the real page after a send), `'reported'` (read in a project that sends there), or nothing: a guess. **A guess never becomes "Sent"**, the job says "Not confirmed" |
| `inside(url)` with a receipt | the thank-you page has an address without the job's number (Apploi). It only counts in the tab that just sent this form |
| `signInBeside: true` | the receipt is known by its own address and its own words, so a sign-in form next to it does not make it doubtful |
| `receiptByKey: true` | the receipt is not under the job's own address, but the job number in it is unique over all companies |
| `closed()` | true when the job is no longer open |
| `refused()` | the page's own error text when it did not take an answer, otherwise `''` |
| `held(text)` | only for a system that takes the application and THEN wants a code from the person's email or phone: its own words for that. The job becomes "Confirm with employer" and is never sent again |
| `question(el)` | the question's text, if it isn't in a label, legend or aria-label |
| `fields(item)` | fixed field names you are sure of: return `'first'`, `'phone'`, `'jobTitle'`... from the list in `valueOf` in `fill.js`. `item` has `el, kind, ask, section, name` |
| `slot(name)` | the name in the code says more than the question does. No match, no answer |
| `value(item)` | what a home-made control holds now, as the person sees it. `undefined` for all others |
| `fill(item, want, key, tools)` | fills in a home-made control. Return true or false, `undefined` for all others. `want.text` is what to type, `want.test(option)` says if a choice is the right one |
| `options` | a selector for your list's choices, so `tools.press` may choose them |
| `afterText`, `afterAttach` | wait for the page's own reaction, for example a list of places or its own resume reader |

### Hooks for home-made controls (engine of December 30, 4 AM)

The six systems built at night each asked for their own change to the engine. All of it is in the shared engine now, under the names they used.

| Part | What |
|---|---|
| `run({ form, me, resume, letter, answers, saved }, tools)` | the system does the whole page itself and returns `{ filled, left }` (Workday) |
| `controls` | selector for answers that are not an input, select or textarea. They come as items of kind `own`; fill and read them with `fill` and `value` |
| `extra(form)` | whole questions the file reads itself: `[{ el, ask, name, required, type, options, covers: [inputs it stands for] }]`. `{ drop: true, covers }` only hides |
| `skip(el)`, `group(el)`, `heading(text)`, `required(item)`, `leave(item)` | not a field; the name of a group of boxes; clean up a heading; its own idea of required (`undefined`: ours); never answer this one |
| `buttons` | selector for buttons that ARE an answer, for `tools.press`. Never a submit button |
| `openers` | selector for buttons that only open a list or calendar, for `tools.press` |
| `taps`, `inner` | selector for small-form buttons, for `tools.tap`; `inner` is the box in which a submit button only saves one entry |
| `tiles(...)`, `history(...)` | jobs and schools that are added one by one, before or after the other questions. Return `{ filled, left }` |
| `inside(url)` | the address is a page of the same application, though it no longer names the job (after a sign-in). It counts until this tab shows another job |
| `page()` | the document the receipt stands in, for a form inside a frame |
| `link()` | on the job's page: the address of its form, when that has a number of its own. The tab goes there, on the same system and host only |
| `handover()` | `{ here: false }` when the company takes applications on another site. The panel says so |
| `asks` | own words for a stop, for example `{ signin: 'Enter your email on this page first' }` |
| `ended()`, `where()` | `'applied'`, `'closed'`, `'broken'`, `'choice'`, `'posting'`, `'byhand'` (the person fills in this page): why there is no form here |
| `isSend(el)`, `now()` | when one button both saves and sends: is it the sending one now; what the page wants (`{ do: 'fill' }` goes over it again) |
| `shownBy(el)` | the button that stands for an upload the page hides. Without it, an upload with another field in the same box counts as a trap and the file never goes in |
| `afterAttach` returning `false` | the page did not take the file |

Added for JazzHR, UKG and ADP (`reports/systems-b-1230/README.md`), free for every system:

| Part | What |
|---|---|
| `none(option)` | this row of a list is the page's own "No answer", though it has a value. Without it a yes-or-no list looks like three choices and stays empty |
| `set(el)` | ticks of one question that each have a name of their own: the name they share |
| `stops: true` | criminal record and health are never answered from anything saved, also not word for word. Only what the person answers on the check screen counts |
| `onePage: true` | has `step()`, but nearly always one page: the panel may say that it found no form |

A receipt that no longer names the job (UKG) counts only with `inside(url)`, on the same host and under the address of the form.

New in `tools`: `tap`, `touch(el, 'list' | 'close' | 'search' | 'up' | 'add' | 'remove')`, `write` (text without telling the page), `decide`, `valueOf`, `degree(kind, option)`, `me`. None of them can press the button that `submit()` or `next()` returns.

The engine now also goes over a page up to five times for questions that appear after an answer, finds fields again after the page redraws them, tries once more what did not hold, waits until the page is calm, and `applyFill.look()` checks every answer again right before a page is left. `person.js` also gives `skills`, and `place`, `notes` (the bullet lines) and `start`/`raw` for jobs and schools. `more.js` adds the address, licenses, the week and repeated entries.

### Saved answers: one matcher

`answers.js` is the only file that decides if a saved answer fits a question. The panel, Autopilot and every system use it, and `fill.js` asks it for you. **Never compare a question with a saved answer in your own file.** If your file reads its fields itself (`run`), ask `tools.match(item)` or `tools.match.saved(question, true)`. In this order:

1. the person's own answer for this job, to the same question word for word, also the examples in brackets;
2. work permit and sponsorship: only the wordings in `work-wordings.js`, never by a rule;
3. what they answered once in our settings, or about this company: the rules in `questions.js`. The answer is chosen from the choices the page really offers.

A question that stands on the page twice, a signature, "I certify" and consent stay with the person.

`tools`: `until(test, ms)`, `wait(ms)`, `press(option)` (list choices only, it refuses buttons and links), `put(el, text)` (works where React or Angular holds the value), `send(el, ...events)`, `seen(el)`, `oneLine`, `norm`, `same`.

`received(text)` is the most important line. Ask for the thank-you address **and** the thank-you words, and return those words exactly as they stand in `text`. The engine (`proof.js`) then checks the rest: the address belongs to this job and company, the words can really be seen, no send button or file box is left, and nothing on the page says "expired", "draft", "already applied", "try again" and the like. A page that only stopped showing the form is not a yes.

**A form of several pages** needs `step`, `next` and `submit`. The engine fills in the page, reads it back, keeps its answers, presses `next`, and waits up to 20 seconds for `step()` to change or a new page to load. `submit` returns the final button only on the last page, and nothing on all others. A "next" button that says submit, send, apply, sign or finish is refused. If the address changes between pages, it has to stay on the host the job started on. `tests/apply/steps.site.js` is a small working example.

## What the engine does for you

- Reads the person from the resume text and what they confirmed (`person.js`).
- Finds fields and questions, answers only questions on its short list, and leaves everything else.
- Never touches private questions: work permit, health, race, gender, age, pay, criminal record, consent, signature.
- Attaches files first, fills in, waits, reads every value back, and gives up a field that did not keep its value.
- Never changes what a person typed. Stops any send while it works.
- Panel, consent window, permission question, "Did you send it?", the talk with the dashboard.

## Tests: rebuilt forms and the score

1. **Look** at 10 or more different real forms, ideally from different kinds of employers (warehouse, nursing, retail, office).
2. **`shapes.json`**: one entry per form: `{ "acme-01": { "url": "https://...", "from": "first", "job": "...", "fields": [{ "kind", "id", "name", "label", "required", "options", "section" }] } }`. Invent the numbers in `url`. For a form of several pages, make one entry per page. Mark the forms you build against `first`, and the ones you keep away until the end `second`.
3. **`render.jsx`**: rebuilds a form from its shape with the same markup and the same behavior as the real controls. Report every value through `held` from `../../held.js`. See `greenhouse` (React) and `lever` (plain HTML).
4. **`key.json`**: the right kind of answer per field, in order: `first, last, full, email, phone, cityState, city, state, country, linkedin, github, website, currentCompany, recentCompany, currentTitle, recentTitle, school, degree, field, highestEducation, schoolEndMonth, schoolEndYear, resumeFile, letterFile` or `leave`. Someone who has not seen the code writes it, from the questions alone.
5. **Install once** with the fixed versions: `cd extension/tests && npm ci && npx playwright install chromium`. `sh extension/tests/run.sh` runs everything from a fresh clone, several tests at a time (`apply/all.cjs`, about 15 minutes on 4 cores). `node apply/all.cjs acme` runs only what has that word in its name. Take the page scripts from `tests/apply/engine.cjs`, never from a list of your own.
6. **Score**: `node extension/tests/apply/score.cjs acme`, first with `first`. Then run `second` once and write that number down before you fix anything. It is the honest one.

Your report: right, empty and wrong for `first` and for the first `second` run, which real pages you could not see and why, and what is still a guess.

**Whole applications.** `tests/apply/systems-c/` has practice forms from the first page to the thank-you for SmartRecruiters, Workable, Ashby and Dayforce, with twenty invented people: every way a send can end is in there. `node systems-c/score.cjs <id>` tells right, empty, wrong and how many questions are left. For another system: add its kinds to `NATIVE`, `TOP` and `LINK` in `forms.cjs`.

## Autopilot

Works on Greenhouse and Lever copies. Every job ends as sent, confirm with employer, not confirmed, needs you or failed, with a counted reason; no step may run without an end. Your part is `submit`, `next`, `done`, `received` and `stop`. Test `received()` like `tests/apply/proof.test.cjs` does, on a rebuilt thank-you page, an error page ("please fix"), a page that says the job is closed, and a bot check. Only the first may say yes.

## Read this first: atsfill (MIT)

`github.com/shbernal/atsfill` has notes, code and local test pages for about 40 hiring systems, watched on live postings through November 2026. For your system read, in this order: `docs/adapters/<id>.md`, `tests/pages/<id>/`, `src/atsfill/adapters/<id>.py`, `tests/test_<id>.py`. It covers workday, oracle, successfactors, smartrecruiters, workable, ashby, bamboohr, paylocity, jazzhr, hireology, paycor, phenom, ukg, taleo, dayforce, adp, adpmyjobs, eightfold, greenhouse, lever and more. Not covered: CareerPlug, Paycom, iCIMS (hCaptcha at the form), Apploi.

- Take: field ids, page order, public question lists, control quirks, "received" signs, the read-back checks, and the test pages as extra local forms. It is Python driving its own browser; ours runs inside the person's Chrome, so port the knowledge, not the browser code.
- Keep the MIT notice: when code or a test page is copied, add its copyright line in `extension/THIRD-PARTY.md` with the file and commit.
- Don't take: its disguised browser (Camoufox), anything that avoids bot checks, making accounts, generating or storing passwords, reading mail for codes. In ours the person does those steps.
- Its notes are strong evidence, not proof. Its run history shows only a few recent passes and none visible for Workday, Oracle or Paylocity. Write your own answer key, then test against its pages as an unseen set where you can.
- ADP MyJobs: pressing Apply can send at once. Never press it without the submit gate.
- Workday: Save and Continue is also the Submit button on the Review page. The gate must sit in front of it there.
