---
'@telamonjs/ui': patch
---

The header of a view dialog no longer crushes the title when it has several `stats`: when they do not fit beside the title, the badge and the subtitle, they go to a line of their own below (it follows the width of the dialog, not of the screen). The badge stays beside a long title instead of falling to the next line. Headers that fit look the same. There, a long text value ends in an ellipsis with the full text in its `title`, instead of being cut at the edge.
