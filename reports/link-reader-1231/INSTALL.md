# Job link reader: install and way back (not live)

`{action: 'read_link', link}` on /job-feed gives `{ok: true, job: {title, company, place, pay, text, closed, cut}}` or `{ok: false, why}`. What a posting does not say is `''`.
Order: our own list by address, the public posting address of a hiring system, then the page itself when robots.txt allows it and it holds schema.org JobPosting. LinkedIn, Indeed, Glassdoor and ZipRecruiter are never asked.

Two switches, both off: `READ_LINKS=on` in the server's `service.env`, and `ON` in `assets/read-link.js`. This branch also holds the search filters: install those first (`server/job-feed/install-filters.sh`).

## Install
1. On the server: `sudo bash /opt/job-feed/keep.sh keep links`, then the usual deploy. The reader still answers "off".
2. The address index of the running list (new lists make their own): `echo "create index concurrently if not exists job_feed_jobs_url on job_feed_jobs using hash (url);" | sudo bash /opt/job-feed/ctl.sh sql feed`
3. Add the line `READ_LINKS=on` to `/etc/job-feed/service.env`, then `sudo systemctl restart job-feed.service`.
4. Ask one public link. If the answer is `link` for a link that opens in a browser, the name service in `/etc/resolv.conf` is not one the service may reach (it may reach 127.0.0.53 only).
5. `ON = true` in `assets/read-link.js`, a new version behind its name in the four pages, publish.

## Way back
- At once: take the line `READ_LINKS=on` out and restart. The page then says "We cannot open links right now" and pasting works as always.
- The page: `ON = false`, publish.
- The program: `sudo bash /opt/job-feed/keep.sh undo links`. The index may stay.

## Tests
`node server/job-feed/test-links.mjs`, `node server/job-feed/test-links-door.mjs`, `node scripts/test-read-link.mjs`
