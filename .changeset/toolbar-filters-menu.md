---
'@telamonjs/ui': minor
'@telamonjs/cli': patch
---

`toolbar.filtersMenu`: on a phone, one "Filters" button holds every filter of a `ListPage`, the status buttons too, in a sheet that ends with "Clear" and "Show 42 results". In one list (`list.toolbar`) or in every one (`<ListDefaultsProvider toolbar={{ filtersMenu: true }}>`).

- A choice applies at once, with one request: the number is the total of the list and follows it while the sheet is open. Closing the sheet without the button keeps what was chosen, the text still being typed in a filter included.
- The active status, no longer in sight, shows as a chip under the bar and counts on the button.
- On a desktop the status buttons stay in the row and the "Filters" panel gets the same two buttons.
- A test that clicked `filter-button-<value>` on a phone opens the sheet first (`list-filters-trigger`); the option there is `list-filter-option-<key>-<value>`.
