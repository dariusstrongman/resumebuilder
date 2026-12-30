# Answers for the Privacy tab

**Single purpose**
Take the job posting a person is looking at to the {{SITE}} Tailor page, so they can have their resume tailored to it. If they say yes, their resume is kept on their device, so they add it only once.

**Why each permission**

| Permission | Reason |
|---|---|
| `activeTab` | Reads the job posting on the page you are on, only when you click the {{NAME}} icon. |
| `scripting` | Runs the bundled script that finds the job title, company and description on that page, and shows the button on sites where you turned it on. |
| `storage` | Holds the posting in memory until your {{SITE}} tab has it. If you say yes, keeps your resume on this device for the next job. It is never synced. |
| `alarms` | Deletes a posting that was not used within 10 minutes. |
| Host: `https://www.atshack.com/tailor/*` | Fills in the posting on the {{SITE}} Tailor page. If you say yes, saves the resume you added there and fills it in for the next job. |
| Optional hosts: linkedin.com, indeed.com, glassdoor.com, ziprecruiter.com, dice.com | Shows a small {{NAME}} button on job pages. Each site is off until you turn it on, and hiding the button gives the permission back. |

**Remote code**: No, I am not using remote code. Every script is in the package.

**Data the extension handles**: tick **Website content** and **Personally identifiable information**.
The text of the job posting is read from the page and put into the person's own {{SITE}} tab. The store counts data as handled even when it never leaves the device, so this box is ticked.
Personally identifiable information is ticked because of the saved resume: it holds what the person wrote in it, such as a name, phone number and address. It is saved only after a yes, on the device only, and goes only into the person's own {{SITE}} tab.
Leave the rest empty: health, financial, authentication, personal communications, location, web history, user activity. The extension does not collect them. It never reads the email address in the order form. It reads the resume on the Tailor page only after it brought a posting there, to see if it is the saved one, and keeps nothing without a yes.

**Tick all three statements.** They are true of the code:
- Data is not sold or transferred to third parties outside the approved use cases.
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used or transferred to determine creditworthiness or for lending purposes.

**Privacy policy**: https://www.atshack.com/extension-privacy.html (the page must be updated first, its new text is on the branch extension-privacy-1229)

## Where to check this in the code

- No network requests of its own: `build.py` refuses to build if it finds one.
- The posting in memory only, 10 minutes, deleted after use: `worker.js` (`KEEP_MS`, `drop`, `dropOld`).
- Posting to one place: `page/tailor.js`.
- Resume only after a yes, on this device only, never readable by scripts in web pages, not in private windows: `worker.js` (`setAccessLevel`, `keep`, `resume`, `forget`), `page/tailor.js` (`offer`), `popup/popup.js` (`setUpResume`).
