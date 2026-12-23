---
'@telamonjs/ui': minor
---

`FileUpload` without `uploadEndpoint` or `presigned` no longer says "Uploaded" for a file it never sent. A picked file now shows "Selected, not sent yet", with no progress bar and no check mark. `onChange` gets the same files at the same moment as before.

The text under the drop zone is readable: MIME types show as extensions (`application/pdf` is "PDF"), a very large `maxSize` meant as "no limit" is left out, gigabytes show as GB, and long text wraps. The new `hint` prop replaces that text, and `hint={false}` hides it. `accept='*/*'` now accepts any file instead of rejecting every one.
