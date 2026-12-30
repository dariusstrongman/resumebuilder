# Chrome extension

One job: a person looks at a job posting, clicks the icon, and the posting is filled in on the [Tailor page](https://www.atshack.com/tailor/). Then they add their resume.

## Change the name

Edit `name` (and `tagline`) in `brand.json`, then run `py extension/build.py`. That changes the manifest, the popup and its logo, the button, the store texts and the privacy text. `site` is the website it opens; leave it unless the website is renamed. While `name` and `site` are the same, the popup shows the site's drawn logo. With another name it shows the mark and the name in type.

After a rename, also run `store/make-pictures.cjs`, because the store pictures show the popup, and put the new privacy text on the site: `py extension/build.py --privacy extension-privacy.html`. New artwork: change `mark` in `brand.json`, then run `make-icons.cjs`.

## Try it

Run `py extension/build.py`. Open `chrome://extensions`, turn on Developer mode, choose Load unpacked, and pick `extension-build/unpacked`. (`src` has placeholders in it and won't load.)

## How it works

| File in `src/` | What it does |
|---|---|
| `popup/` | What a person sees: the job title, company and first lines, a way to fix them, and one button. |
| `page/reader.js` | Finds the posting showing right now. Order: JobPosting data, the board's own layout, the main text of the page, the selected text. It only counts as sure when it matches what is on screen. If the data leaves out a requirements or duties section that shows on the page, that section is added. |
| `worker.js` | Keeps the posting in memory for one Tailor tab, then deletes it: after use, when the tab closes, or after 10 minutes. |
| `page/tailor.js` | Runs on the Tailor page only. Puts the posting in the box like a paste. Asks before it replaces another posting. Never touches the resume. |
| `page/button.js` | The optional button. It runs only on a job site where the person turned it on. |
| `shared/sites.js` | The five sites that can have the button. |

The address never carries the posting. The extension makes no network requests of its own.

## Test

Needs Node, Python 3, and Playwright with its Chromium. The tests build first, load the real built extension and open the popup through the toolbar action. The browser gets a local copy of this site and cannot reach anything else.

```
node extension/tests/boards.test.cjs      # every board and general pages. PART=1/3 runs a third
node extension/tests/handoff.test.cjs     # new tab, open tab, drafts, slow page, offline, time limit
xvfb-run -a -s "-screen 0 1280x900x24" node extension/tests/button.test.cjs    # needs python-xlib
OUT=some/folder node extension/tests/looks.cjs dark                            # pictures of every state
node extension/tests/live.cjs sites.json  # by hand: a few real public pages, slowly, stops at the first block
```

All jobs and companies in the tests and pictures are invented.
