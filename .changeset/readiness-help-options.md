---
'@telamonjs/ui': minor
---

`ReadinessChecklist`: `ReadinessItem.canMarkNotUsed` decides per item where "Not used" shows (`true` in any status but `notUsed` / `notApplicable`, a passing item too; `false` never; unset keeps the failing/unknown rule), and `countOptional` counts optional items in the percentage and in "N of M" like any other check. Without them the output is unchanged.

`HelpDrawer`: `searchable` adds a search box over the "On this screen" articles (by title, case- and accent-insensitive); `HelpArticle.readAt` shows "Read on <date>" and, with the new `onUnread`, "Mark as unread" instead of "Mark as read"; new article sections `before` ("Before you start"), `troubleshooting` ("If something goes wrong") and `media` (a video as an external link); a step's `title` is now optional. The new `getArticle(id)` is tried before `getArticles(key)` and shows that article alone, and turns on "Copy link" on each article (the current URL with the param set to the article id, inline confirmation, a read-only field when the clipboard is unavailable). Without the new props the output is unchanged.
