---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

**The default changes**: texts that were under 4.5:1 are now over it, in light and dark.

- Grey text on an open, selected or hovered row, in a neutral `StatusBadge`, in the selection bar and on the idle side of Work / Configure is darker (`text-foreground/70`).
- Error messages, the `*` of a required field and destructive menu items are `text-red-700 dark:text-red-400`, no longer `text-destructive`, which is a background color and could not be read on a dark one.
- The confirm button is `bg-red-600` or `bg-green-700`, one step darker. A destructive `Button` gets darker under the pointer, not lighter.

**What an app has to copy.** The color of a filled button is the app's own token. In your `globals.css`, light mode (`:root`):

```css
--destructive: 0 72.2% 50.6%; /* was 0 84.2% 60.2%: "Delete" had 3.6:1 */
--muted-foreground: 215.4 16.3% 44%; /* was 46.9%: 4.34:1 on --muted */
```

With a light `--primary` (white text under 5:1), the button gets too light under the pointer: set the new `--primary-hover` to a darker one, in the same format. Without it the hover is as before.

`@telamonjs/ui/styles` and new apps have the two values already.
