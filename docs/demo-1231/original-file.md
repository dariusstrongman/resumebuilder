# Keeping the original resume file: what it would take
A proposal. Nothing here is built for the site or switched on. Today the site keeps the words of a resume, its name and the day, never the file. The demo also keeps the file, in memory only, so View can show the person's own layout.

## What it gives, and what it costs
- View shows the resume as the person made it. That is all it adds: match % and Tailor need only the words.
- A file holds more than its words: a photo, comments, hidden properties. We would hold more about each person, and a leak would be worse.
- Storage is small: at 5 MB or less for each person, 1,000 people need 5 GB at the very most, and usually far less.

## Place
- A new private storage bucket, `own-resumes`, in the database project we already use. Not public, and no public links, ever.
- One file for each person, at `<user id>/<id>`. `<id>` is new for every upload and random. The person's own file name never goes into the path: it stays in the table `own_resumes`.
- `own_resumes` gets one more column, `file_key`, empty for everybody who added a resume before. Empty means View shows the words, as now.

## Limit
- 5 MB, and only PDF and .docx. Set on the bucket itself, so the server refuses what the page would have refused.
- The type a browser sends proves nothing. Always hand the file out as a download (`attachment`), and draw it with our own PDF and Word readers. Never open it as a page on our address.
- One file for each person, checked in the access rule too, or one account could fill the bucket.

## Who may open it
- Row rules on `storage.objects` for this bucket: signed in, and the first folder is the person's own id. The same rule for reading, adding and deleting. No changing in place.
- Nobody signed out. No address that works without the sign-in: the page fetches the file with the person's own sign-in, not with a shared link.
- The job server and the apply server do not get it. They need words only.

## Adding and replacing, in this order
1. Upload the new file under its new id.
2. Save the words, the name and the new `file_key` in the row.
3. Delete the old file.

If 1 fails, save the words anyway: the resume works, and View shows the words. If 3 fails, the old file is left without a row, and the daily cleanup takes it.

## Deleting
- **Delete on the Resumes page:** delete the file first, then the row. If the file cannot be deleted, say it was not deleted and offer it again. Never say "deleted" while the file is there.
- **Closing the account:** the row goes with the account by itself. Files do not. `scripts/account-delete/account_delete.py` has to list and delete this bucket (`files_sql`), and check afterward that nothing is left. This must be live before the first file is kept.
- **Daily cleanup:** delete every file that is older than one day and has no row pointing to it.
- Delete files through the storage service, not with SQL. SQL removes only the entry and leaves the file behind.
- Backups: write down how long a deleted file may still be in one, and say so on the privacy page.

## Words that would have to change
- Privacy page: "We keep the text, not the file" would be wrong. It would become: "We keep the file and its text until you delete or replace it, or close your account."
- View: no change. Delete: "the file and its text leave your account".

## In the code
- `assets/own-resume.js` already has the place for it: `window.ATSOwnFile` with `put` and `show`. Without it the page works as it does today.
- It would also need a `drop`, called before the row is deleted, because here the server does not do that by itself as the demo does.
- The Word drawing in the demo uses two free libraries, docx-preview (Apache 2.0) and JSZip (MIT), about 175 KB together. They would load only when someone presses View.

## Test before it goes live
- A second person and a signed-out visitor cannot read, add or delete the file.
- 5 MB and one byte is refused by the server, and so is a wrong type.
- After Delete, after Replace and after closing the account, the old file is gone.
- A Word file with a script link, a remote picture or hidden comments does nothing and shows none of it.

## Needs the owner's decision
Keep the file at all? Recommended: not yet. Start with the words only, and add the file when people ask to see their own layout.
