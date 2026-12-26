---
'@telamonjs/ui': patch
---

In an `AdminForm`, the error of a field is read with its control: `aria-describedby` pointed at an id nobody had. The help text (`description`) of `relationship`, `multiselect`, `time`, `fileupload` and `richtext` is linked to the control too, and `Combobox`, `MultiSelect`, `TimePicker`, `FileUpload` and `RichTextEditor` take `aria-describedby`.
