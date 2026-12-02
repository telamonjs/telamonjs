---
'@telamonjs/cli': patch
---

`generate module`: the detail hub's header is one compact line.

- `[id]/page.tsx` draws the view header with `DetailHeader` instead of the dialog header: icon, title and subtitle, the status and the stats as badges instead of stat cards, and at the right, always in this order, the view header's own actions, Edit (for writers; icon-only below `sm`, labelled) and maximize.
- `config.tsx` exports the view header's "Open record" action as `openRecord`; the detail page leaves that one out of its header and keeps any other actions `config.custom.tsx` gives the view header.

Regenerated detail pages import `DetailHeader`, so they need the `@telamonjs/ui` release that adds it.
