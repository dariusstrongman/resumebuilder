# Answers for the Privacy tab

**Single purpose**
Take the job posting a person is looking at to the {{SITE}} Tailor page, so they can have their resume tailored to it.

**Why each permission**

| Permission | Reason |
|---|---|
| `activeTab` | Reads the job posting on the page you are on, only when you click the {{NAME}} icon. |
| `scripting` | Runs the bundled script that finds the job title, company and description on that page, and shows the button on sites where you turned it on. |
| `storage` | Holds the posting in memory until your {{SITE}} tab has it. |
| `alarms` | Deletes a posting that was not used within 10 minutes. |
| Host: `https://www.atshack.com/tailor/*` | Fills in the posting on the {{SITE}} Tailor page. |
| Optional hosts: linkedin.com, indeed.com, glassdoor.com, ziprecruiter.com, dice.com | Shows a small {{NAME}} button on job pages. Each site is off until you turn it on, and hiding the button gives the permission back. |

**Remote code**: No, I am not using remote code. Every script is in the package.

**Data the extension handles**: tick **Website content** only.
The text of the job posting is read from the page and put into the person's own {{SITE}} tab. The store counts data as handled even when it never leaves the device, so this box is ticked.
Leave the rest empty: personal information, health, financial, authentication, personal communications, location, web history, user activity. The extension does not collect them. It never reads the resume or the email address on the Tailor page. (It checks if a resume is there, only to choose where to put the cursor and what to say.)

**Tick all three statements.** They are true of the code:
- Data is not sold or transferred to third parties outside the approved use cases.
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used or transferred to determine creditworthiness or for lending purposes.

**Privacy policy**: https://www.atshack.com/extension-privacy.html (the page must be updated first, its new text is on the branch extension-privacy-1229)

## Where to check this in the code

- No network requests of its own: `build.py` refuses to build if it finds one.
- Memory only, 10 minutes, deleted after use: `worker.js` (`KEEP_MS`, `drop`, `dropOld`).
- Posting to one place: `page/tailor.js`.
