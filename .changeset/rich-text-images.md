---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The rich text editor uploads images: with `onUploadImage: (file) => Promise<string>` (on `RichTextEditor`, `RichTextEditorLazy` and the `richtext` field) the toolbar button opens the files, and images can be pasted and dropped, several at once. The text stays free meanwhile, and a failure is told in a toast. `accept` and `maxSize` are the ones of `FileUpload`. A `blob:` address of an image passes the sanitizer.

Its `ref` has `insertText` and `insertHtml`, for what the app inserts at the cursor.

**The default changes**: the placeholder shows (it never did), in the language of the app when there is none; and the address of a link or image is asked in a small box, in the three languages, instead of `window.prompt`. The box also removes a link, completes `acme.com` to `https://acme.com` and refuses `javascript:`. With nothing selected the address becomes the text of the link.
