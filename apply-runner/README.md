# Apply runner (prototype)

Fills in and sends applications on a server, with the extension's own engine. The person's computer can be off; what only they can do, they do on a phone. **It runs against local copies only, nothing is deployed, and every system is switched off for real use.**

The decision for the owner is in `DECISION.md`. **The newest state, with numbers, go-live and undo: `SERVER-FREE.md`.** The mailbox: `deploy/MAIL.md`. Employer accounts, on paper: `ACCOUNTS.md`.

## What works

| | Tested result |
|---|---|
| Greenhouse, Lever, Hireology and an invented four-page form, as copies | sent once each, with the receipt read |
| 200 applications in the line at once | 200 sent, none twice, 54 seconds |
| Runner killed while filling in | another one starts over, sent once |
| Runner killed right after a "Next" that may have sent | "Not confirmed", never opened again |
| Runner killed right after the click | "Not confirmed", never sent again |
| Runner frozen, then awake again | the other one sent it, the first sends nothing |
| Two runners as two processes, same job, 300 tries | exactly one gets it every time |
| Same job twice in the line | sent once |
| Question, bot check, sign-in, code, consent box | done on a phone-sized browser, then the run goes on |
| Password typed in the live view | not in the database, a file, the log or the job |

## 1. One engine

The runner has no form reader, matcher, filler or gate of its own. It loads the files that `extension/build.py` writes. What had to be separated from Chrome:

| New or changed in `extension/src-apply/apply/` | What moved |
|---|---|
| `bridge.js` (new) | how a script on the page talks to the program around it. In Chrome the extension's worker, here the runner |
| `rules.js` (new) | steps, time limits, endings and their words, from `auto-worker.js` |
| `gate.js` | `decide()`: the permission to send, without Chrome's storage. The runner asks the same function inside one database step |
| `packet.js` (new) | the check of an application that is handed over, from `worker.js` |
| `sites.js` | `placeOf()`, from `auto-worker.js` |
| `auto-page.js` | can wait while the person does a check, and reports the choices of open questions. In Chrome it still stops as before |

Still Chrome's own: tabs, windows, alarms, permissions, the panel, the line-up, daily Autopilot. Here the queue, the browser and the phone page take their place.

## 2. The runner

`src/runner.mjs` takes a job, starts a new browser for it, and throws the browser away after it. `src/store.mjs` writes every step to disk first. The mark "this was sent" and the step before the click are written together or not at all. After a crash, a job at that step is never opened again.

- **States:** Sent, Not confirmed, Confirm with employer, Needs you, Failed. A receipt nobody has seen on a system yet never counts as Sent.
- **Who presses Send** (`src/modes.mjs`, `modes.json`): Review by default, the person taps Send on every application. Hybrid and Auto are built, tested and locked. The question is asked inside the same database step that records a send.
- **Agreements** (`src/page-more.js`): the full text goes to the phone, the person ticks there, and exactly that tick is put on the page, only under the very same words.
- **After a "Next"** a job only starts over on systems marked `restart` in `switches.json`, and only when the form went on. No real system has that mark.
- **Our own trouble is not the job's:** no disk, no browser, no launcher means the line waits.
- **Limits:** the extension's own. The person's daily limit (25 at most), two per company in 30 days, one job at a time per person, and two at a time per job site.
- **Switches:** `switches.json`, one per system: `on`, `chrome` or `off`.

## 3. Needs you, on a phone

`web/` and `src/phone.mjs`. One card per job: job, company, pay, the resume that goes, open questions as big buttons, agreements in full, Send. The next card is there at once. For a check, a code, a sign-in or a consent box, the person sees and uses the page of their own session. The browser waits 10 minutes, then closes; it opens again when they come. Where we can't show an agreement in full, or a tick from here would not be true ("I filled this in myself"), they do it on the page and press Submit there.

**Passwords:** never stored or logged. But they pass through our server's memory on the way to the page, so "never seen" is only true for people and files. Only leaving sign-ins to Chrome avoids that, and that is what I recommend.

## 4. Honest

- The browser says `HeadlessChrome` and `AtshackApplyRunner/0.1` in every request, and does not hide that it is automated. No proxies, no borrowed addresses.
- `robots.txt` is read first. If it keeps us out, no page is opened.
- A refusal (such as 403 or 429, or a page that says no to programs) ends it at once. That site is marked "Chrome only" for everybody.
- "Did a bot fill this in?" always goes to the person. An answer that would hide us is not sent.

## 5. People's data

- Names, links, answers, files and proof are encrypted, with a key per job and per person. System, step and times are readable.
- **Resume and answers are deleted the moment a job ends, but for the copy of what was sent.** That copy is locked, is for the person only, and goes with the proof after 7 days. A job that waits for the person: 7 days.
- What stays is an unreadable mark per sent job, so it is never sent twice, until the person presses "Delete everything about me".
- Words of a page are only shown or compared. No AI reads them, and nothing in them can start an action.

## Measured

This machine: 4 cores at 2.3 GHz, 15 GB. Greenhouse copies, everybody a different person.

| Browsers at once | Applications | Per minute | Middle time each | Most memory | Processor busy |
|---|---|---|---|---|---|
| 4 | 60 | 44 | 5.3 s | 0.6 GB | 17% |
| 8 | 60 | 80 | 5.6 s | 1.1 GB | 31% |
| 16 | 80 | 143 | 6.3 s | 1.9 GB | 62% |
| 32 | 96 | 203 | 8.8 s | 3.4 GB | 81% |
| 50 | 200 | 226 | 12.4 s | 5.1 GB | 94% |
| 100 | 200 | 223 | 22.9 s | 9.8 GB | 96% |
| 12, four systems mixed | 60 | 93 | 5.2 s | 1.2 GB | 26% |
| 24, every answer 8 s late | 48 | 46 | 31.1 s | 2.7 GB | 22% |

- All of them were sent, none twice.
- **200 browsers at the same moment did not run.** 100 took 9.8 GB, so 200 would not fit. All 200 jobs waited in the line together.
- **One small server like this carries about 32 at once** on copies; more than 50 brings nothing, the processor is full. For real pages I count with 30.
- **Cost:** about 1 second of processor time each. At full speed that is about 1 cent per 1,000 applications on a $126 server. Real cost comes from waiting servers, not from work; see `DECISION.md`.
- Processor time includes the fake company server. The browser sandbox was off, because everything here runs as root; I checked separately that it works for a normal user.

## Tests

```
cd extension/tests && npm ci        once
cd apply-runner && npm ci               once
sh apply-runner/test/run.sh         all runner tests, about 4 minutes. With 1 to 5: one part
sh apply-runner/test/walls.sh       what the browser container can reach (Docker)
sh apply-runner/deploy/here.sh up   the containers without the server, for test/power.mjs
sh apply-runner/test/no-way-out.sh node apply-runner/test/bench.mjs --jobs=200 --slots=50
```

The last results are in `SERVER-FREE.md`.

## What went wrong, and what I found

- **I can't rule out that a real Greenhouse address was reached.** While looking for an error, I ran a small check whose browser went through this machine's proxy, against its own setting. It tried two Greenhouse addresses, `robots.txt` and an invented job number, up to four times each. No personal data was in it, nothing was filled in or sent. The proxy's log does not show if they got through.
- The extension's own tests have the same gap on machines with a proxy: the first request of a new tab can leave. I ran part of them that way before I noticed. Since then everything runs in `no-way-out.sh`, a network without an exit, and the runner checks that the fake server answers before it opens anything. **Please use that script for the extension tests too.**
- **The extension opens a job again that was already sent,** and only refuses at the send button. I saw this in its code and did not change it. On a form whose "Next" already sends, that could send twice. The runner checks before opening. Autopilot is off everywhere, so nobody is affected; it should be fixed before it goes on.

## Not done

- Real pages: everything here is a copy. How real sites treat a server is unknown.
- Dropdown lists don't open in the live view, because the picture does not show them.
- Messages to the phone ("something needs you") are only a hook. The link with a key stands in for the site's sign-in.
- Eight systems ran through the runner: the first four, and SmartRecruiters, Workable, Ashby and Dayforce as practice copies (`test/systems-c.test.mjs`). The other systems share the engine but were not tried here.
- Files on this machine: a key service, containers and a locked network are listed in `DECISION.md`, step 4.
