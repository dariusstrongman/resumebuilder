# ATSHack Chrome extension

One job: a person looks at a job posting, clicks the ATSHack icon, and the posting is filled in on the [Tailor page](https://www.atshack.com/tailor/). Then they add their resume.

## Try it

Open `chrome://extensions`, turn on Developer mode, choose Load unpacked, and pick `extension/src`.

## How it works

| File in `src/` | What it does |
|---|---|
| `popup/` | What a person sees: the job title, company and first lines, a way to fix them, and one button. |
| `page/reader.js` | Finds the posting showing right now. Order: JobPosting data, the board's own layout, the main text of the page, the selected text. It only counts as sure when it matches what is on screen. |
| `worker.js` | Keeps the posting in memory for one Tailor tab, then deletes it: after use, when the tab closes, or after 10 minutes. |
| `page/tailor.js` | Runs on the Tailor page only. Puts the posting in the box like a paste. Asks before it replaces another posting. Never touches the resume. |
| `page/button.js` | The optional button. It runs only on a job site where the person turned it on. |
| `shared/sites.js` | The five sites that can have the button. |

The address never carries the posting. The extension makes no network requests of its own.

## Build

`bash extension/build.sh` checks the files against a fixed list, looks for code the store does not allow, and writes `extension-build/atshack-extension-VERSION.zip` (not in git).

## Test

Needs Node and Playwright with its Chromium. The tests load the real `src` folder and open the popup through the toolbar action. The browser gets a local copy of this site and cannot reach anything else.

```
node extension/tests/boards.test.cjs      # every board and general pages. PART=1/3 runs a third
node extension/tests/handoff.test.cjs     # new tab, open tab, drafts, slow page, offline, time limit
xvfb-run -a -s "-screen 0 1280x900x24" node extension/tests/button.test.cjs    # needs python-xlib
OUT=some/folder node extension/tests/looks.cjs dark                            # pictures of every state
node extension/tests/live.cjs URL         # by hand: one public posting, where robots rules allow it
```

`make-icons.cjs` draws the icons. `store/make-pictures.cjs` makes the store pictures. All jobs and companies in the tests and pictures are invented.
