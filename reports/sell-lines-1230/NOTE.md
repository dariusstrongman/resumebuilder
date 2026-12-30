# Sell lines: how to mount them

All four need `/assets/ats-tokens.css` (or `ats-site.css`), `/assets/sell-lines.css` and `/assets/analytics.js`. Each file has one switch at the top,
`SHOW`: `'a'` or `'b'` is the wording, `''` turns it off. Demo: `reports/sell-lines-1230/` (`?w=b` for the second wording).

## Already live on this branch
**The gap** (`assets/gap-offer.js`) is mounted by `assets/posting-match.js` on the five pages that carry the check.

## For the dashboard
```html
<div id="job-nudge"></div>
<script src="/assets/job-nudge.js"></script>
```
```js
var nudge = ATSJobNudge.mount(document.getElementById('job-nudge'), { jobs: jobs, plan: 'free', packUses: 3, tailorAll: fn, buyPack: fn });
nudge.update({ jobs: jobs, packUses: 2 });   // after every change
```
`jobs` are the objects `toJob()` in `assets/jobs.js` makes (id, stage, resumeId, posting). `tailorAll(ids)` gets exactly the jobs the button named.

## For whoever owns the checkout
Not mounted by us: `tailor.html` and `tailor/index.html` are left alone. Suggested places on the Tailor page:
```js
// right under the pay button
ATSQuote.mount(quoteHost, { pay: payButton });
// right above the pay button; call update() when the posting box loses focus, not on every key
var line = ATSPostingPay.mount(payHost, jobText.value, { pay: payButton });
jobText.addEventListener('change', function () { line.update(jobText.value); });
```
- "Get all 4 ready, $4" needs a checkout that takes several jobs in one payment. Until there is one, `tailorAll` cannot do what the button says when no uses are left.
- Prices stand in one place in each file: `PRICE` in `gap-offer.js` and `posting-pay.js`, `EACH` and `PACK` in `job-nudge.js`. Change them together with the checkout.
- Hide the pay line when a pack use or Pro covers the resume: it says $1.

## Counts
`sell_line_shown` and `sell_line_clicked` with `block`, `wording`, `state` (and `page` for the gap). Never any text, name, email or job.

## Quotes on the site
Home page, "What people told us after they sent theirs.": Cameron S., Kris S., Lonnie S., Malik B., Jay G., Myah D. Pricing page: Cameron S., Lonnie S., Kris S.
In rotation: Kris S., Malik B., Myah D. Left out: Cameron S. and Lonnie S. (about offers and a job, which beside a price reads like a promise; Cameron's is also long), Jay G. (not about the resume).

## Tests
```
node --test tests/posting-pay.test.mjs
node scripts/posting_pay_score.mjs --list
node scripts/test-sell-lines.mjs            (--browser, --width to run a part)
node scripts/job_check_browser.mjs
```
