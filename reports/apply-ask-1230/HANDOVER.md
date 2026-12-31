# Handover: apply-ask-1230

Base: 96e0e1f7 has the reviewer's SHIP, on condition that its page tests are green. This commit is on top of it and is not reviewed. Add new commits on top, rewrite nothing.

## What this commit does
1. **Saved words that can mean two things.** The setup skill "Server" with 4 years answered "experience with a server?" with 4. Rule for the whole class: such a word answers only when the question clearly means that skill. If unsure, the person is asked.
   - `questions.js`, `meant(key, question)` returns `role`, `name`, `unsure` or an empty text (one meaning only). `savedAs` checks how the person wrote the saved skill.
   - Job words (server, host, cook, nurse, words ending in -er, -or, -ist): "as a cook" and "cook experience" answer; "with a cook" is asked. For server, host, runner, driver and a few more, "server experience" is asked too.
   - Program words (Access, Word, Office, Go, R, C and more, list `TWO_WAY`): only with a capital letter in a normally written question, and only if saved with a capital letter. Names of one or two letters may be saved small.
   - Excel is not in that list on purpose: "excel experience" has one meaning.
   - Pop-up answers use the same rule in `answers.js` (`skillOf`, `fromSkill`, field `sense`).
2. **A reading fault:** "with an excavator" and "with Access" lost their first letter in `yearsIn`, so they were asked. They are read correctly now, so a few more questions fill in than before. Look at those with care.
3. **Yes/No buttons** are gone from "Do you have a referral code?", notice period, best time to call, GitHub, reference and a manager to contact (`shape` in `answers.js`). "Do you understand Spanish?" no longer stands with the agreements.

## State
- Matcher test: 729 passed, 0 failed.
- Not run on this commit: near misses, both builds, page tests, server check.
- Page tests on the commit before (96e0e1f7) were not finished at handover. Finished and green: second, look-alikes, and two of the open-form groups. No failure seen so far.

## Left to do
1. Run everything below on this commit. The hard line is 0 wrong.
2. Try more words of the class yourself, both ways. The lists are by hand, so words are certainly missing.
3. Known and accepted: an exact repeat of the same question ("with Access", later "with access") reuses the pop-up answer. "as a manager" is always asked, by an older rule.
4. Recheck by the reviewer, of the lines changed since 96e0e1f7 only.
5. Then the final commit goes to the owner of the apply server, and the coordinator runs the hidden forms. Do not open those.

## How to run
From the root of the repository:

    node extension/tests/apply/one-matcher.test.cjs
    node extension/tests/apply/near-misses.test.cjs
    python3 extension/build.py --apply
    python3 extension/build.py --apply --tests

Page tests, on a cloud machine and as root, after `npm ci` and `npx playwright install --with-deps chromium` in `extension/tests` and `npm ci` in `apply-runner`. They also need xvfb, xauth, openssl, iproute2 and python3-xlib. Set `NODE_PATH` to `extension/tests/node_modules`.

    cd extension/tests
    node apply/all.cjs modern one- near questions --jobs=3 --out=../../o
    node apply/all.cjs hourly workday small second look-alikes flow breaker --jobs=3 --out=../../o
    node apply/all.cjs "unseen 1" --jobs=2 --out=../../o

Repeat the last line with "unseen 2", "unseen 3", "unseen 4", "unseen opened" and "unseen2" for the open forms. Every log must say `WRONG: none`. Server check, from the root after the test build: `node apply-runner/test/check.test.mjs`.
