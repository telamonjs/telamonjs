---
'@telamonjs/ui': minor
---

**Change of behaviour: a `currency` field without a value is empty and emits `null`, no longer a zero.** An optional schema with plain `z.string()` or `z.number()` must accept `null` (`.nullish()` or `.nullable()`), and so must the API behind it. A required field left empty now fails the validation instead of saving `0.00`; `z.coerce.number()` still turns the `null` into 0, so put `z.string()` before it (`z.string().pipe(z.coerce.number())`).

- Empty shows the zero of the locale ("0,00") as the placeholder; a `placeholder` of your own wins.
- Clearing the text, or deleting when the value is already zero, emits `null`. Typing 0 keeps 0, and a stored zero shows as "0,00".
- In a form that submits `FormData` (`createAction`, `updateAction`), an empty `currency` is left out, as `number` and `float` already were, instead of arriving as `0.00`.
- `disabled` reaches the input, as in the other number fields.
