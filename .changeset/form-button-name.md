---
'@telamonjs/ui': patch
---

The main button of a form is named by what is written on it: "Create", or the `submitText` of the form, where a screen reader always heard "Save form" and voice control did not find it. The same for a Cancel button with a `cancelLabel` of its own. "Save" and "Cancel" keep the names "Save form" and "Cancel form". A test that finds the button of a create form by the old name must use the text on the button.
