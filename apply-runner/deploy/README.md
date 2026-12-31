# On our own server

One Oracle server, next to the ATSHack API. Everything here is a test: no port is opened, no container has a network, nothing starts after a reboot, and every system in `switches.json` stays off.

| File | What it does |
|---|---|
| `Dockerfile` | two images. `apply-browser`: Chromium and `box.mjs`, nothing of ours. `apply-runner`: the runner, the mailbox and the tests |
| `launcher.py`, `apply-launcher.service` | starts one browser container per job with fixed limits, and removes it when the job's connection closes. Only it may use Docker; the runner knows its socket file and nothing else |
| `apply.slice` | all of it together: 2 cores, 4 GB, and behind the API when both want the processor |
| `seccomp.json` | Playwright's own list plus `chroot`, so Chromium's own sandbox works without any capability |
| `server.sh` | `install`, `test`, `in <command>`, `halt`, `go`, `disk`, `stop`, `remove`. `halt` is the stop button for everything |
| `here.sh` | the same containers on a machine without systemd, for tests |
| `MAIL.md` | DNS, port, mail service, what is kept, go-live and undo of the mailbox |
| `send.sh` | sends the last commit to the server |

A browser container has no network, a read-only disk, no capability, 700 MB, 1 core, 256 processes and 45 minutes. It reaches one socket file, behind which the fake company server sits. `src/boxes.mjs` gives the runner such a browser in place of a local one when `RUNNER_LAUNCHER` is set.

## Mailbox

`src/mailbox.mjs` receives, checks, forwards; `src/read-code.mjs` finds a code; `src/mail-codes.mjs` types it into the waiting page. `src/mail-main.mjs` runs it as a program of its own, with its own key and database: it is the only part strangers talk to.

- `mail-systems.json` says per system if a code may be typed by us (`auto`) and which sender it must come from. A code that asks if a person is there (Greenhouse) or that belongs to a sign-in is `person`. No real sender is on the list yet, so today every code goes to the customer.
- The runner calls it through `hooks.code`, at the end of `hold()` in `runner.mjs`.
- Mail that could not be passed on shows on the customer's page: the sender and the time, not the text.
- It never presses a button that sends an application, never follows a link, and never types while the customer is looking at the page.

Tests: `test/mailbox.test.mjs` and `test/mailbox-hard.test.mjs` (made-up mail, invented DNS), `test/power.mjs` (200 applications while runners are killed).
