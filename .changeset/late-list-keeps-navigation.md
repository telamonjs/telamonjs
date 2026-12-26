---
'@telamonjs/ui': patch
---

A list that mounts right after the user clicks a link no longer cancels that navigation. The list writes its defaults (sort, filters) in the address when it mounts, and a mount between the click and the arrival of the new page replaced the navigation in flight: the click seemed to do nothing. While a navigation is under way, `useUrlSync` writes made with `replace` now go to the address only, without asking the router.
