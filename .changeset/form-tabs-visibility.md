---
'@telamonjs/ui': minor
---

- **The default changes:** with `useTabs`, a form section hidden by `visibleWhen` takes its tab away, and so does one with no field to show (all hidden, or `editOnly` in a create form). Before, the tab stayed and opened a hidden or empty section. When the open tab goes, the first one opens; the steps, the dots, "Next" and the jump to the tab with an error count only the tabs on screen.
- `badgeTone` on a `TabItem` (`ContentTabs`, `AdminTabs`, `ContentPortal`) colors the count of the tab: `'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple'`.
