# Better resume title at the source (n8n, not done yet)

The website already shows good names for old and new rows. This only makes the saved title good as well.
Two workflows, the node "Process Request" in each. Base: the copies kept on 12-30; compare with the live node first.

## 1. Both workflows: add once, near the top of the node

Copy from `assets/saved-resumes.js`, unchanged: `clean`, `ROLE_END`, `FIRM`, `PROSE`, `DEPTS`, `ACR`, `SMALL`, `titleCase`, `readRole`, `JOB_HEAD`, `ANY_HEAD`, `endOf`, `latestTitle`. Then:

```js
function savedTitle(jobTitle, resumeText, tailored) {
  if (jobTitle) return jobTitle;
  let role = ''; try { role = latestTitle(resumeText); } catch (e) {}
  return role ? role + ' Resume' : tailored ? 'Tailored resume' : 'General Resume';
}
```

## 2. Tailor: the insert into `resumes`

- old: `title: pJobTitle || (cleanupMode ? 'Resume cleanup' : 'Tailored resume'),`
- new: `title: savedTitle(pJobTitle, pResume, !cleanupMode),`

## 3. Payments: the insert into `resumes`

- old: `title: jobTitle || (sess.job_posting?.length >= 10 ? 'Tailored resume' : 'Resume cleanup'),`
- new: `title: savedTitle(jobTitle, result.resume_text, sess.job_posting?.length >= 10),`

## 4. Payments: do not ask for a job title when there is no posting

The step "Extract the job title from this posting" gets the words `'Resume cleanup'` when there is no posting, so its answer can be saved as the job title.
Put `if (sess.job_posting && sess.job_posting.length >= 10)` before that call, as the grade above it already has.

`target_role` stays empty when no job title was found. "Tailored resume" stays the saved title when nothing can be read: the website knows that label.
On the website a title saved this way shows as it is, without "General" or "Tailored" on the second line. Nothing else changes.
