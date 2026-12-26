---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

The Save button of a form that is the page can sit in the page header: `formId='order-form' hideButtons` on `AdminForm`, `EditForm` or `CreateForm`, and `<Button type='submit' form='order-form' loading={save.isPending}>` in the `actions` of `AdminHeader` or `DetailHeader`. The recipe is in the form pattern of the docs.

**The default changes**: `hideButtons` also hides Cancel and the submit button of a form with tabs, where it did nothing (`EditForm` has tabs by default). Previous and Next stay, and on a phone the bar goes away.
