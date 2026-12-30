# Add one application system

One system is one file, plus one test folder. You don't edit anything another system uses.

| Yours | What |
|---|---|
| `src-apply/apply/sites/<id>.js` | what is special on this system |
| `tests/apply/sites/<id>/` | rebuilt forms, the answer key, the score |

Need a change in `fill.js`, `person.js`, `worker.js` or `panel.js`? Write down what and why, and hand it to the owner of the engine. Don't edit them on your branch: six systems are being built at once.

`extension/src` is the normal extension. Leave it alone. Try your work with `py extension/build.py --apply` (python3 on Linux). It writes `extension-build/unpacked-apply`, finds your file by itself, and adds your `origins` to what Chrome may ask for.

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
  received: () => '',                             // the page's own words when it says "we got it", otherwise ''
  stop: () => null,                               // 'signin', 'code' or 'captcha' while one is showing
};
```

Everything below is optional. Leave it out and the engine's own way is used.

| Part | When you need it |
|---|---|
| `step()` | a form of several pages: a short name for the page showing now. When it changes, the new page is filled in |
| `next(form)` | the "Next" or "Save and continue" button. Never the final one |
| `done(form)` | true when this page has no open required field and shows no error |
| `question(el)` | the question's text, if it isn't in a label, legend or aria-label |
| `fields(item)` | fixed field names you are sure of: return `'first'`, `'phone'`, `'jobTitle'`... from the list in `valueOf` in `fill.js`. `item` has `el, kind, ask, section, name` |
| `slot(name)` | the name in the code says more than the question does. No match, no answer |
| `value(item)` | what a home-made control holds now, as the person sees it. `undefined` for all others |
| `fill(item, want, key, tools)` | fills in a home-made control. Return true or false, `undefined` for all others. `want.text` is what to type, `want.test(option)` says if a choice is the right one |
| `options` | a selector for your list's choices, so `tools.press` may choose them |
| `afterText`, `afterAttach` | wait for the page's own reaction, for example a list of places or its own resume reader |

`tools`: `until(test, ms)`, `wait(ms)`, `press(option)` (list choices only, it refuses buttons and links), `put(el, text)` (works where React or Angular holds the value), `send(el, ...events)`, `seen(el)`, `oneLine`, `norm`, `same`.

`received()` is the most important line. It must need two things at once, for example the thank-you address **and** the thank-you words, with the form gone. A page that only stopped showing the form is not a yes.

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
5. **Score**: `node extension/tests/apply/score.cjs acme`, first with `first`. Then run `second` once and write that number down before you fix anything. It is the honest one.

Your report: right, empty and wrong for `first` and for the first `second` run, which real pages you could not see and why, and what is still a guess.

## Autopilot

Being built in the engine. Your part is `submit`, `next`, `done`, `received` and `stop`. Test `received()` on a rebuilt thank-you page, an error page ("please fix"), a page that says the job is closed, and a bot check. Only the first may say yes.
