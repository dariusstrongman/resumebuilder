# What the extension needs from the site

**The Tailor page needs no change.** The extension fills in `#go-job` the same way a paste does, so the page counts the words and keeps its own draft. A saved resume goes in through the page's own "Paste text" and "Preview resume" buttons.

**The privacy page must change before the store review.** `/extension-privacy.html` still describes the old extension from May, and the store rejects an extension when its privacy page does not match the code. The new page is ready on the branch `extension-privacy-1229`. Put it live just before you submit, with that day as its date.

## Please keep these names on the Tailor page

If one changes, the person gets a "Copy posting" button or a less exact cursor position, and nothing is lost.

| Name | Used for |
|---|---|
| `#go-job` | the posting box |
| `[name="resumeMode"][value="tailor"]` | leaves "Clean up" mode, which has no posting box |
| `[data-cv]`, `[data-cv-swap]`, `[data-save-text]`, `[data-resume-status]`, and `displayText` and `fileName` in the draft `atshack:tailor:workspace-draft` | the saved resume: see that one was added, and fill it in |
| `[data-resume-preview]`, `#go-cv`, `[data-file-label]`, `#userEmail` | where the cursor goes next |
| `.tailor-progress`, `dialog[open]` | the page is busy, so the extension opens a new tab |
