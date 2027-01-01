# phone: 390, 768, and the slow and offline moments

Where: `assets/phone.css` (the last stylesheet of the dashboard), small parts of `account.html`. Check: `node scripts/test-demo-phone.mjs`.

## Fixed
- A new person on a slow line ended on an empty Applications page. Now they always land on Jobs.
- Slow: Jobs was an empty page. Every page now shows its outline at once, and after 4 seconds one line says it is still loading.
- Offline: the bar says "You are offline" on every page and width. Searching offline said "Not saved"; now it says why and keeps what was typed. It clears by itself.
- No answer from our server: it was an endless outline. Now there is a reason and Try again, and the page opens by itself when the internet is back.
- Empty Applications and Resumes jumped up 48 px after loading. They stand still.
- iPhone: no box zooms the page in any more (all 16 px). Menu lines, footer links and the close button are 44 px to press.
- 768: two cards in a row in Applications, the two offers beside each other, the application panel with short lines, no empty room in the blue box of a job.
- Tailor from the dashboard: at 768 the Back button was cut off, at 390 the last tab. All fit now, the first tab is called Jobs like in the dashboard, and a member no longer reads "No account needed".

- Editor pages (/builder/): they only run that one line of script by its fingerprint. A new version number without a new fingerprint takes the dashboard's bar away there. Both changed together now; the "outside" part of `scripts/test-dashboard.mjs` catches it.

Could not run: `scripts/test-job-feed-page.mjs` needs `supabase/functions/_shared/job-feed/facts.mjs`, which is not in demo/all.

LANE COMPLETE
