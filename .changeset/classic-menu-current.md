---
'@telamonjs/ui': patch
---

Classic menu (`ModernSidebar`): the item of the current page has `aria-current="page"` and the section that holds it `aria-current="true"`. A section is no longer lit by an address that only starts the same (`/orders-old` lit the section of `/orders`).
