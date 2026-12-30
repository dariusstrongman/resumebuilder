# Speed and ease of use on a phone, 12-30

Branch `cloud/speed-access-1230`, from `bug-walk-1229`. No page HTML was edited, no page text changed, checkout files untouched.

**In short:** the site was already in good shape on a phone; the Builder's first page was the one slow page. It now downloads 1.0 MB instead
of 5.7 MB and its main picture is there about 1.7 seconds sooner on a slow phone. Other pages gain about 11 KB each, no more. What is left
needs changes in the pages; they are listed below with the exact lines.

## Before and after

These are lab numbers from one machine, not what visitors measured. Same setup both times: a local copy served with HTTP/2 and gzip and
10-minute caching like the live host, outside scripts (Google tag, Supabase, pdf tools) served from local copies, order and sign-in servers
answered locally. Middle of three runs.

Lighthouse, mobile:

| Page | Score | Largest paint, ms | Blocking time, ms | Layout shift | KB | Requests |
|---|---|---|---|---|---|---|
| Home | 83 → 84 | 4303 → 4301 | 154 → 162 | 0 → 0 | 1510 → 1499 | 49 → 49 |
| /tailor/ | 92 → 90 | 2701 → 2730 | 275 → 276 | 0 → 0 | 669 → 658 | 41 → 40 |
| **/builder/** | **55 → 71** | **6676 → 4651** | **655 → 322** | 0 → 0 | **5787 → 1069** | **44 → 23** |
| Grader | 87 → 91 | 3601 → 2919 (noise) | 203 → 190 | 0 → 0 | 618 → 607 | 26 → 26 |
| Pricing | 95 → 97 | 1888 → 1742 | 227 → 183 | 0 → 0 | 543 → 532 | 18 → 18 |
| Blog post | 93 → 93 | 2401 → 2452 | 249 → 217 | 0 → 0 | 586 → 575 | 15 → 15 |
| Role page | 86 → 85 | 4109 → 4101 | 144 → 146 | 0 → 0 | 647 → 636 | 12 → 12 |
| Comparison | 85 → 85 | 4109 → 4034 | 245 → 175 | 0 → 0 | 640 → 628 | 12 → 12 |

Real slowed connection and processor (1.6 Mbit/s, 150 ms, processor 4 times slower, 390 x 844). KB counts everything after a full scroll:

| Page | Largest paint, ms | Page loaded, ms | Slowest tap, ms | KB |
|---|---|---|---|---|
| Home | 2220 → 2240 | 3513 → 3316 | 80 → 88 | 964 → 952 |
| /tailor/ | 936 → 924 | 2039 → 1975 | 48 → 48 | 670 → 658 |
| **/builder/** | **5632 → 3872** | **7344 → 5581** | 64 → 48 | **5669 → 1070** |
| Grader | 1256 → 1224 | **3700 → 2626** | 72 → 72 | 693 → 681 |
| Pricing | 1020 → 1012 | 1252 → 1213 | 56 → 56 | 543 → 532 |
| Blog post | 1052 → 1052 (middle of 7) | 1471 → 1418 | 56 → 56 | 587 → 575 |
| Role page | 1800 → 1752 | 1776 → 1733 | 56 → 72 | 806 → 795 |
| Comparison | 1752 → 1720 | 1732 → 1694 | 56 → 64 | 719 → 708 |

How to read it: only the Builder rows, the Grader's "page loaded" and the KB columns are clear of the noise. The same unchanged page moved by
up to 0.6 s in Lighthouse between runs (home 3.7 and 4.3 s, Grader 3.0 and 3.6 s; single Grader runs went from 1.8 to 3.8 s on both
versions). The blog post's first set of three read 1048 → 1408 ms; seven runs each gave 1052 and 1052, so that was one bad set. Taps opened
the phone menu and a question; every page answers in under 100 ms.

## What was fixed

1. **Builder first page (5.7 MB → 1.0 MB).** It loaded the 4 MB PDF engine only to redraw four sample pictures it already showed. The saved
   pictures are now the redrawn ones (sharper than before and a third smaller) and the page keeps them. The engine loads when someone starts a resume.
   Source: `builder-app/src/look-picker.tsx`, `landing.tsx`. So that no page had to change, the same edit was made inside the served file
   `builder/assets/app-6JRhq_SW.js`; a fresh build of the source gives the same code, apart from one free-grade message that was already newer
   in the source than in the served file.
2. **Flash on the Builder's refresh.** The old version failed `refresh_frames.py` there at 390 and 1440, signed in and out. It is clean now
   (`assets/builder-shell.css`).
3. **Google tag after the page has loaded** on the pages that use `assets/analytics.js`, as the other pages already do. Events before that
   wait in the same queue. Forwarding pages still ask for it before they leave, where they gave it time before.
4. **Fonts 11 KB smaller** (Newsreader 103 → 92 KB, Figtree 20 → 19.5 KB): same characters, weights and kerning.
5. **Small links are 27 to 30 px tall to the finger** (were 19 to 22) where a link stands alone in a line or list row.
6. **Readability tools:** the orange word "hired" on the home page is a hair darker (4.46 → 4.61 to 1; 4.5 is the limit), and the grader's
   upload button is now named by the words on it, for voice control.

`builder-app/scripts/refresh-samples.mjs` no longer replaces the sharp Builder pictures with smaller ones.

**Seen on the page:** full-page pictures of all eight pages at 390 and 1440 match before and after. The one intended difference is the shade
of "hired" (2 steps out of 255 in the comparison). The Builder's pictures are also sharp from the first moment instead of sharpening later.

## Checks

- `first_paint.py --check`: 105 pages ok. `header_check.py`: 0 problems on the eight pages (5 widths, 3 states) and on every page at 390 and 1440 signed out.
- `refresh_frames.py`: every page at 390 signed out, 107 ok, 0 flash. The eight pages in all six states at both widths: 95 ok, 1 flash (see Doubts).
- axe at 390 and 1440, keyboard walk at 390 and 1440, widths 320, 360, 390, 430, 768 and 200% zoom (a 1280-wide window at half its width): no sideways scroll, no control
  covered or out of reach, no keyboard trap, phone menu closes with Esc and gives focus back. The Builder's preview window keeps focus inside
  and returns it. With the phone keyboard open the posting, email and grader boxes stay visible. No field makes an iPhone zoom in.
- WebKit: the same width checks passed on all eight pages.
- The repo's `tests/` and `scripts/test-*` pass. In `builder-app`, type check, token, entry and flow tests pass; one import test failed once
  while the machine was busy and passed twice after. The Builder's full browser and PDF comparison suite was not run.

## Left, with the exact change

Worst first. The first three were tried on a copy; the gains are lab numbers.

1. **`resume-grader.html`, lines 109 and 110:** delete the two `<script src="https://cdnjs.cloudflare.com/...">` lines (jspdf and
   html2canvas). Only the old "Download Resume PDF" button uses them and this page has no place for it. 160 KB less (607 → 447).
2. **`builder/index.html`, line 36:** delete the three `<link rel="preload" as="image" ...>` for `modern.png`, `executive.png` and `bold.png`; keep
   `atshack.png`. They are far below the first screen and compete with the main picture. Largest paint 4651 → 4426 ms.
   The next Builder build has to do the same (`builder-app/scripts/prerender.mjs`).
3. **Role and comparison pages:** in the main sample picture change `sizes="(max-width:480px) 90vw, 420px"` to
   `sizes="(max-width:480px) calc(100vw - 48px), 420px"`, the width it really has. `scripts/samples_are_pictures.py` line 74 writes it.
   Role page 4100 → 3816 ms and 37 KB less, only on phones with a less dense screen; most phones rightly keep the larger picture.
4. **35 pages load `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`:** change to `@supabase/supabase-js@2.121.0`, and the same in
   `assets/account-menu.js` line 51 in the same commit. Same bytes today; it stops an outside release from changing the site unseen, and
   browsers keep it a year instead of a week.
5. **`index.html`, sample row:** `<div class="track" data-track>` → `<div class="track" data-track tabindex="0" role="region" aria-label="Sample resumes">`.
   Clears the last serious axe finding. The arrows already work by keyboard.
6. **Role page:** two sections carry the same name. In the second one, change
   `aria-label="Customer Service Representative Resume Example and ATS Keywords"` to `aria-label="Guide"`.
7. **Blog posts and `builder/index.html`:** no "Skip to content" link. Blog: add `<a class="sr" href="#main">Skip to content</a>` right after `<body>`, as on `pricing.html`.
8. **Heading steps:** `index.html` `.crop__doc` uses `<h5>` under an `<h2>`, and the Builder footer uses `<h4>`; use `<h3>` with the same class and style.
9. **Home sample dots** are 10 to 20 px wide on a phone. The arrows do the same job, so nothing is out of reach; widening them moves the row.
10. **Home, filter buttons above the samples:** when tabbed to, their top 8 px sit under the menu bar. `scroll-margin-top:80px` on them in the page's
   own styles would clear it.

## Doubts

- One recording of the home page (signed in with a draft, 390) showed the company strip a moment late. It did not come back in one earlier run
  or in 8 repeats on each version. Nothing changed here touches it: the page is released at its first section, and the strip comes right after.
- With the Google tag after load, a visitor who leaves the Grader or Builder before it has finished loading is no longer counted. That is
  already so on most pages.
- Someone who starts a resume right away now waits for the engine at that moment. On the slowed phone, starting 8 seconds in, the first live
  preview came 28.6 s after the tap; the old version had not shown it when the 30-second test ended. On a fast connection it is 0.9 s instead of 0.35 s.
- The served Builder file keeps its old name with new content; a browser may use the old copy for up to 10 minutes.
- WebKit here is the Linux version, not Safari on an iPhone, and the phone keyboard was imitated by shrinking the screen.
- The repo's Python checks ran through a small stand-in that passes their commands to the Playwright already on this machine.
- The first WebKit run opened the local home page without outside addresses blocked. It may have sent the live health check and a page view or
  two to Google. They were blocked after that.
