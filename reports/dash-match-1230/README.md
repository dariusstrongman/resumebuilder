# Job match and Find jobs like this

Open `/reports/dash-match-1230/` on a local server. Everything in it is invented. The pictures were made by the test below.

Load on the page, in this order: `assets/ats-tokens.css`, `assets/job-match.css` (styles for both pieces), then `assets/posting-match.js`, `assets/job-match.js`, `assets/find-jobs.js`. Load them only for signed-in pages that show jobs.

```js
// list row: two lines, 40 px high, only spans
var m = ATSJobMatch.mount(host, job, { resumeText: latest, small: true });
// the job's page
var m = ATSJobMatch.mount(host, job, { resumeText: latest, earlierText: before, onPosting: function (text, job) { return save(job.id, text); } });
var f = ATSFindJobs.mount(host, { title: job.title, place: job.place });
m.update(job, options); f.update({ title: title, place: place }); m.destroy(); f.destroy();
```

- `job.resume.text` is used first and called "the resume you tailored for this job". Without it, `resumeText` is used and called "your latest resume".
- `earlierText` is the resume as it was before tailoring. Without it, no change is shown. `resumeText` is never taken for it, because it may be another resume.
- `onPosting` saves a pasted posting. Without it, no paste box is shown.
- Neither piece draws a card. Put each host inside one.
- The line about the browser button waits behind `BROWSER_BUTTON = false` in `assets/find-jobs.js`.

Tests: `node scripts/test-job-match.mjs` (Chromium and WebKit, 390 and 1440 wide, and the time for 60 jobs).
