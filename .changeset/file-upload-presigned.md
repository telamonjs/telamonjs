---
'@telamonjs/ui': minor
---

`FileUpload` gains a `presigned` prop: direct-to-storage multipart uploads (S3-style presigned part URLs). Each file goes in parts straight to the bucket with `XMLHttpRequest`, with a progress bar that follows the bytes, retries with backoff and a fresh URL on network errors, timeouts, 5xx, 408 and 429, a wait while the browser is offline, and an abort (plus `abortUpload`) when the file is removed, the component unmounts or the upload finally fails. New types `PresignedUpload`, `PresignedUploadSession` and `PresignedUploadPart`. The `Progress` primitive now passes `value` to its root, so the bar exposes `aria-valuenow`.
