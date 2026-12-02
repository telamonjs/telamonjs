---
'@telamonjs/cli': minor
---

`telamonjs lint` warns with `prefer-notify` when `toast`, `useToast` or `Toaster` is imported from `@telamonjs/ui`: that toast never shows under the `Sonner` toaster generated apps mount; use `notify`. The generated `AGENTS.md` shows `Sonner` in `LayoutProviders` and the `telamonjs-ui` skill names `notify` for notifications.
