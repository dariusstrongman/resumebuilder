# Applying from our servers: decision paper

December 30, 2026. For the owner. How it was built and tested: `README.md`.

## Recommendation

**Don't start yet for everybody. Allow a first real test with 5 to 10 volunteers on one system, Greenhouse, after a lawyer has said yes.** The technology works and is cheap. What decides this is whether the job sites accept applications from a server, and we can't learn that from copies.

Keep the extension as the main product. The server is an extra for people without a computer at hand.

## Which systems

Nothing is switched on. `switches.json` says "Chrome only" for all 22 systems.

| Group | Systems | Why |
|---|---|---|
| **First candidate** | Greenhouse | One page, no account, and we know what its receipt looks like from two open projects. Against it: it uses reCAPTCHA, and its account agreement forbids robots (from a search result; I did not open the page). Whether that covers a guest who applies is question 1 for the lawyer |
| **Next, each with one thing to solve** | Hireology | Nobody has seen its real receipt |
| | Lever | One page, no account, and its receipt is read in open projects like Greenhouse's. Its terms and its bot checks still have to be looked at |
| | Paylocity | Every form ends with an acknowledgement only the person may tick, so they press Submit in the live view |
| **Chrome: they check for bots** | Ashby, Workable, SmartRecruiters, BambooHR, JazzHR, CareerPlug, Dayforce, Apploi | A server looks like what these checks are made to stop. We don't go around them |
| **Chrome: an account or a code** | Workday, SuccessFactors, Taleo, iCIMS, UKG, Oracle, ADP | The password or code would pass through our server |
| **Chrome: the site speaks against it, or too little is known** | Phenom (robots.txt), Paycor (receipt never seen), ADP MyJobs (its first button can already send) | |

The reasons come from the notes in the extension's own system files. I opened no job site to check them.

## Monthly cost

Assumed: 100 applications per person and month. A real one takes 30 seconds, 3 seconds of processor time and 400 MB. One in five needs the person for 3 minutes. **The copies needed far less** (5.5 seconds, 1 second, about 120 MB); real pages are heavier, and the volunteer test will give the true numbers.

| People | Applications | Own servers | Browserbase | Steel | Browserless |
|---|---|---|---|---|---|
| 100 | 10,000 | about $300 | $30 | $18 | $45 |
| 1,000 | 100,000 | about $350 | $232 | $297 | $344 |
| 10,000 | 1,000,000 | about $800 | $1,880 | $1,620 | $4,100 |

- **Own servers:** DigitalOcean, 4 processors and 16 GB, $126 each. Two are enough up to 1,000 people (one is a spare), four for 10,000. Added is my own guess for database, keys and monitoring: $50, $100, $300.
- **Hosted** prices are only the browsers. Queue, phone page and database still have to run somewhere. Browserless prices are for yearly payment.
- **Not in here:** support, the lawyer, a security check, and work to keep up with changing forms. These will cost more than the servers.
- At 10,000 people the price is not the limit. 45,000 applications a day from a few addresses of ours is something every job site would notice.

**My choice: own servers.** At a small size hosted is cheaper, but Browserbase, for example, records sessions unless told not to, and offers zero retention only in its Enterprise plan. Resumes would also go to one more company.

Prices read December 30, 2026: [Browserbase](https://www.browserbase.com/pricing), [Steel](https://steel.dev/pricing), [Browserless](https://www.browserless.io/pricing), [DigitalOcean](https://www.digitalocean.com/pricing/droplets). On retention: [Browserbase](https://docs.browserbase.com/account/enterprise/zero-data-retention).

## The three biggest risks

1. **The sites don't want us, and the applicant pays for it.** An application can be marked as spam without anybody telling us, and our "Sent" would still be true. Many people behind a few addresses look like a bot farm. We say openly what we are, so refusing us is easy.
2. **We hold people's data and touch their sign-ins.** In Chrome everything stays with the person. Here resumes and answers are on our machine, and a password typed in the live view passes through its memory. We never store it, but **"we never see it" would not be true**, and we must not write that. The way around it: no system with a sign-in on servers.
3. **One mistake hits everybody at once.** A changed form or a wrong rule goes out hundreds of times before someone looks, and an application can't be called back.

## Steps to a first real test

1. Lawyer answers questions 1 to 4 below, in writing.
2. Ask Greenhouse if they accept this, and show them the name our browser sends. A no ends it there.
3. Decide on the wording for volunteers: what runs on our server, what is stored, for how long.
4. Build what the prototype leaves out: the site's own sign-in in place of the link, email or push messages, a key service, a locked network where the browser can only reach the open internet and nothing of ours, one container per job, alarms, and a stop button for everything.
5. Have somebody outside check the security.
6. Take the lock to the fake server out, in its own reviewed change.
7. One of us applies to a job at an employer who knows and agreed. Look at the application on the employer's side.
8. 5 to 10 volunteers, on jobs they really want. At most 3 a day each, one at a time per site. **The person sees the filled form and approves every single one.**
9. Two weeks. Ask volunteers and willing employers what arrived.
10. Stop at once on: anything sent twice, any wrong answer, any refusal by the site, any data seen by the wrong person.
11. Go on only with no wrong answers, no double sends, at least 95 of 100 receipts confirmed, and no sign that server applications are treated worse.

## Questions for a lawyer

1. Do Greenhouse's terms, or those of the employer, bind a person who applies as a guest? Do they forbid a service that fills in and sends for that person?
2. Is one approval enough for us to send in someone's name? What does it have to say, and may it cover several jobs?
3. If the person approved it, who is responsible for a wrong answer about work permit, criminal record or disability?
4. Must the employer be told that a service sent it, beyond what our browser says of itself?
5. Resumes and answers about health, race or military service on our servers: which state laws apply, and what do we need (notice, contract with the hosting company, plan for a leak)?
6. May a person sign in to their own account through our browser if the site forbids sharing access?
7. After "delete everything", may we keep a mark that a job was sent, so it is not sent twice?
8. A person asks us to press Submit on a consent box they ticked. Is that their consent? (We don't do this today. They press it.)
9. Does any state treat us as an employment agency?
