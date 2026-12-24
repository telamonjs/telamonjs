---
'@telamonjs/ui': patch
'@telamonjs/cli': patch
---

Dependency updates (Radix UI, TipTap, React Aria, Recharts, TanStack Virtual, DOMPurify), and the same versions in the app templates. An app that pins `@radix-ui/*` to exact versions should raise them to the ones in the template (for example `@radix-ui/react-dialog` 1.3.4): two copies of a Radix package do not share the stack of open layers. New monorepo apps start with `class-validator` 0.15.
