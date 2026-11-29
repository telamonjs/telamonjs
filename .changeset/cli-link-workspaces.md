---
'@telamonjs/cli': minor
---

`telamonjs link` / `unlink` in multi-app workspaces.

- In a workspace (`pnpm-workspace.yaml` globs, or `workspaces` in the root `package.json` for npm and yarn), both commands now edit every package, the root included, and every `@telamonjs/*` entry of `dependencies` and `devDependencies` (not only `@telamonjs/ui` in one app). `workspace:` dependencies are left alone.
- With pnpm, packages with peer dependencies (`ui`, `auth`, `permissions`, `queue`) become injected `file:` dependencies and the others (`cli`, `logger`) a `link:`; every `workspace:^` dependency of a linked package (transitively) gets a root `pnpm.overrides` entry. npm and yarn workspaces get `file:` specifiers and the override in the root `overrides` / `resolutions`.
- `unlink` restores each entry's specifier committed at `HEAD` (else `^` + the latest published version); a round trip leaves the files byte-identical.
- `--package` takes several directories or `package.json` paths to limit the scope.
- Single-app projects behave as before.
- The `--monorepo` template's pre-commit hook unlinks when any workspace `package.json` is linked, not only `apps/web`.
