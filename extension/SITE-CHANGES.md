# Changes the site needs

**The Tailor page needs no change.** The extension fills in `#go-job` the same way a paste does, so the page counts the words and keeps its own draft.

## Before the store review: the privacy page

`/extension-privacy.html` still describes the old extension from May. The store rejects an extension when its privacy page does not match the code. The new text is ready in [`site-privacy.patch`](site-privacy.patch). It changes the middle of that one page. From the repo root:

```
git apply extension/site-privacy.patch
```

Then change "Last updated: May 26, 2026" near the top of the page to the day it goes live.

## Please keep these names on the Tailor page

The extension uses them. If one changes, the person gets a "Copy posting" button or a less exact cursor position, and nothing is lost.

| Name | Used for |
|---|---|
| `#go-job` | the posting box |
| `[name="resumeMode"][value="tailor"]` | leaves "Clean up" mode, which has no posting box |
| `[data-resume-preview]`, `#go-cv`, `[data-file-label]`, `#userEmail` | where the cursor goes next |
| `.tailor-progress`, `dialog[open]` | the page is busy, so the extension opens a new tab |
