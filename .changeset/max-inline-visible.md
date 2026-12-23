---
'@telamonjs/ui': patch
---

`display.maxInline` of the row actions now counts only the actions the row shows. An action hidden by `visible` used to take the place, so a row whose only action came second showed just the "⋯" menu. The menu's separator is also in the right place when some inline actions do not fit.
