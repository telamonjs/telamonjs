---
'@telamonjs/ui': minor
---

`notify` is exported from the root: sonner's `toast`, the same one the library's own toasts use, shown by the `Sonner` toaster apps mount (`notify.success('Saved')`, `notify.error('Failed', { description })`). The root `toast` and `Toaster` (the shadcn toast, which only shows under its own `Toaster`) are deprecated in favor of `notify` and `Sonner`; they keep working. The stop-impersonation notice now shows under `Sonner` too.
