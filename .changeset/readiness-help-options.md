---
'@telamonjs/ui': minor
---

`ReadinessChecklist`: `ReadinessItem.canMarkNotUsed` decides per item where "Not used" shows (`true` in any status but `notUsed` / `notApplicable`, a passing item too; `false` never; unset keeps the failing/unknown rule), and `countOptional` counts optional items in the percentage and in "N of M" like any other check. Without them the output is unchanged.
