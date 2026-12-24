---
'@telamonjs/ui': minor
---

The queues panel of the jobs dashboard always shows how many queues need attention: the filter is now called "Attention" and its buttons fit a panel of about 440 px, and where they still collapse into a dropdown (a narrower panel, a phone) the dropdown says "3 need attention". For your own toolbars, `TabToolbar.FilterButtons` has `collapsedNote`, a short text that stays on that dropdown.

The job details open in a real dialog (role, name, focus trap, focus back to the button that opened it), and the group headers of the queues table say whether they are open (`aria-expanded`).

The job counters above the timeline follow the width of their panel: they no longer overlap or cut their labels beside a sidebar.
