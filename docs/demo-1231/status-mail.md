# mail: "Their emails"
Open the demo, press **Their emails** in the strip at the bottom. Three emails, each on a computer or a phone, light or dark. Nothing can be sent from it.

| Email | What you see |
|---|---|
| Your ATSHack account is ready | The decided words, nothing added. A real email file, with a dark look and a plain text version: `email-templates/welcome.html`, `welcome.txt`. Not connected to anything. |
| {Name}, your resume is ready | The live words, with the name and the last job tailored in the demo. The look follows the picture on How it works; the real file is not in this repository, so small details may differ. |
| Reset your ATSHack password | The template in `email-templates/reset-password.html`, exactly as it is there. |

## Worth a look
- The reset email still has the old look: black, lime button, no logo. It is the only one that does not match, and its small print is hard to read (contrast 3.1; 4.5 is the usual minimum). Shown as it is, not changed.
- The order email has no dark version in this repository.
- The welcome button opens /tailor/, the same place the dashboard's own Tailor links open.
- Not shown, because their words are not in this repository: confirm your address, receipts, and emailed codes. They are named on the page, not made up.
- Dark is how a mail app that follows the email's own dark colors shows it (Apple Mail). Some apps, like Gmail on a phone, change colors their own way; that needs a real test email.

## For who joins the branches
Changed in `scripts/demo_all.mjs`: one import, one strip button (`#m`), one route (`/demo-mail`), and the strip may wrap on a phone. Everything else is in `scripts/demo_mail.mjs`.

## Checked
`node scripts/test-demo-mail.mjs` at 1440, 768 and 390: every email, size and color: exact welcome words, pictures, no cut text, readable text (reset aside), links stay in the demo, refresh and the way back.

LANE COMPLETE
