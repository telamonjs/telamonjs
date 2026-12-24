---
'@telamonjs/ui': minor
---

- `ViewPortalDialog` and `dialogs.view.portal` take `footerActions`: the record's main actions in a fixed footer, at the right (on a phone, equal widths on one line while the labels fit, else on more lines). They are row actions (`visible`, `enabled`, `permission`, `confirmDialog`, `handler`), and the record is read again after one succeeds. No footer without an action to show, nor while a section is being edited. New type `PortalFooterAction`.
- `headerConfig.badges`: up to three more badges in a line under the subtitle, in any dialog header and in `DetailHeader`. Every header badge accepts `className`.
