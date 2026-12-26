---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

Two options for the look of a rich dialog header, which needed CSS of the app before:

- `headerConfig.stats.position: 'below'` puts the stats on a line under the title, in `stats.columns` equal columns. Default: `'beside'`, as before.
- `headerConfig.iconStyle: 'plain'` shows the icon in its color without the filled circle. Default: `'circle'`, as before.

`<DialogDefaultsProvider headerStatsPosition='below' headerIconStyle='plain'>` sets them for the app.

**The default changes** in one point: an icon given by name to a dialog header, a stat, a form section, an empty list, a `ListNotice` or a card is looked up in the app's `setIconResolver` first, as in the menus. Before, only Lucide's own names were found there, so the app's icons showed as a circle; a name in both is now the app's.
