---
'@telamonjs/ui': minor
'@telamonjs/cli': minor
---

A sixth status tone, `'purple'`, wherever a `StatusTone` goes: badges, dots, notices, counts of the menu, tabs and toolbar buttons, `Progress` and cards, and the `tones` of a module definition. For a state that is none of the others, such as "in review".

`STATUS_TONE_BADGE`, `STATUS_TONE_DOT` and `STATUS_TONE_CARD_COLOR` have it already. A map of your own over **every** tone needs one more line to compile. In a `Record<StatusTone, string>` of classes:

```ts
purple: 'border-purple-200 bg-purple-100 text-purple-800 dark:border-purple-800 dark:bg-purple-900 dark:text-purple-100',
```

(or `purple: STATUS_TONE_BADGE.purple`, `purple: STATUS_TONE_DOT.purple`). A map from your own values to a tone, such as `Record<OrderStatus, StatusTone>`, compiles as it is.
