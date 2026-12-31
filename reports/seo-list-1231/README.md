# seo-list: 30 ATS resume sites, compared (US, 2027)
Draft page: `ats-resume-sites.html`. It is noindex, in no sitemap, and no page links to it.
**See and check it:** `python3 scripts/resume_sites.py --check && python3 -m http.server 8123`, then open http://127.0.0.1:8123/ats-resume-sites.html

## What works, and the proof
- 30 sites in five groups, A to Z inside each: pay once 7, free builder 5, subscription 9, auto apply 5, checker 4. ATSHack is second in its group, marked "Ours", with its weak points.
- One list in `scripts/resume_sites.py` feeds the table, the entries and the markup. `--check` passes: 30 sites, noindex, no sitemap, FAQ markup equal to the visible text.
- Sorting by site, need or first charge at 1440, 390 and 360: the scroll place, table height, page height and column widths stay equal. Layout shift 0. Nothing is wider than the screen.
- Site checks pass: geo, words, table_stack, seo_schema, sitemaps, llms, page dates, social heads. The Python browser checks (`table_hint.py`, `word_break_check.py`, `crumbs_check.py`) need the Python Playwright package, which is not here. I ran my own word-break and width check in Node at six widths.
- The page is 78 KB of HTML with no hero picture and no fade-ins.

## What does not work yet
**This session's network blocked every maker's site.** I read none of them today. 17 rival prices come from our own dated checks of December 25 to 30, already on our live pages; ours is from pricing.html. The other 12 sites have no price, 8 of them never opened. The auto apply group has no facts beyond what each site is for.

## What ranks now (search tool, Dec 31; listings only, pages could not be opened)
- "top 30 ATS resume sites in US": mostly lists of the hiring software employers buy, plus job-board posts. No list of 30 resume sites came up. Our page says in its FAQ which kind it is.
- "best ATS resume builders", "30 best tools": lists of 7 to 12 by Toptal, Geekflare, VisualCV, BeamJobs, Kickresume, Jobscan, Teal, Huntr. VisualCV ranks itself first.
- What their listings lack: 30 sites, the day each price was read, and what the second charge is. Prices for the same tool differ between lists. Our table has first charge, "then", and a day and page for each price.

## Before and after, second commit
| Page | Before | After |
|---|---|---|
| No sign-up: title | Free ATS Resume Checker, No Sign-Up \| ATSHack | Free ATS Resume Checker, No Sign-Up or Email \| ATSHack |
| description | Check your resume with no account, no email and no card. … then compare it with one job posting, free. | Free ATS resume checker with no sign-up, no email and no card. … then compare your resume with one job. |
| first heading | What do you have to give to get a result? / Only the resume. | Do you need an account or email to check your resume? / No, you only need the resume. |
| Pay once: title | Pay-Once Resume Tools: No Subscription, Prices Compared | One-Time Payment Resume Builders and Tools, No Subscription |
| description | Compare resume tools you can pay for once, with no renewal: … | Resume builders and tools with a one-time payment and no subscription: … |
| H1 | Resume tools you can pay for once. | Resume builders and tools you can pay for once. |
| first heading | Which resume tools can you pay for once? | Which resume builders and tools take a one-time payment? |
| first answer | (ended at the lifetime plans) | adds: If you want a builder, look at CVflow, Novoresume and Rezi. |

Prices, billing and privacy texts are unchanged. llms.txt and llms-full.txt were rebuilt to match.

## Claims I could not confirm
Search listings said the following. None of it is on the page as a fact, because nobody opened the site.
- **Simplify:** autofill free; Simplify+ $19.99 a week or $39.99 a month. **LazyApply:** $99, $149 or $999 a year. **LoopCV:** a free plan; paid from €9.99 a month, or $9.99.
- **JobCopilot:** $5.90 to $12.90 a week, sources disagree. **AIApply:** Premium $29 a month, Auto Apply extra, sources disagree. **Huntr:** free plan; Pro $40 a month.
- **VisualCV:** free plan with a watermark; Pro $9 to $25 a month, sources disagree. **Freesumes:** checker free with no sign-up.
- For these 8, what each is for comes from its search listing, and the entry says so.
- **MyPerfectResume, Resume Now:** price, free part and strength. Renewal comes from company replies on BBB.org. **ResumeNerd:** price and free part.
- **FlowCV:** paid price and sign-up. **ApplyMate, resumerewrite.io, Resume.co:** the free part.
- **Zety:** its price is from a copy saved December 22. **CVflow:** which of its two prices a US buyer sees.
- Every rival price on the page: not read again today.

## What the owner has to decide
1. Allow these sites in the cloud network settings, or open the 12 pages by hand, before going live. I advise against publishing with 12 of 30 unpriced.
2. Then go live: remove noindex, add it to the sitemap and link it from /compare/. No page can promise a place on Google.
