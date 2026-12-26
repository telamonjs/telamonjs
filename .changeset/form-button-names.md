---
'@telamonjs/ui': patch
---

The buttons of a form are announced by the text they show: "Salvar" and "Cancelar", no longer "Salvar formulário" and "Cancelar formulário" (the same in English and Spanish, and "Salvando..." while it saves). An end-to-end test that looked for the longer name with an exact match must use the visible text. The messages `telamonjs.form.saveForm`, `cancelForm` and `savingForm` are gone.
