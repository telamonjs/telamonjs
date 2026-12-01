---
name: telamonjs-maintainer
description: >-
  How to change and ship the TelamonJS framework itself (this monorepo: @telamonjs/ui, data, auth, permissions,
  logger, queue, cli): the gate order, public-API and generated-docs rules, changesets, the release through CI
  with trusted publishing, parallel work in worktrees, and handling change requests from consumer apps. Use it
  for any task that edits packages/*, apps/docs or apps/example in the telamonjs repo, prepares or verifies a
  release, bumps versions, answers a consumer's request for a framework change, or reviews a framework PR,
  even if the user only says "fix this in TelamonJS", "ship it" or "release".
---

# Maintaining TelamonJS

`AGENTS.md` at the repo root is the contract (packages, traps, conventions, where each fact lives). Read it
before the first edit of a session. This skill adds the workflow around it: how a change goes from a request to
a published version that consumer apps install.

## 1. Before touching code

- Read the package README and the relevant docs page. The **evidence rule** applies to you too: a public name
  exists only if it is in `docs/exports.md` or the entry point's `.d.ts`.
- Bug or consumer report: reproduce it with a failing test first (TDD), then fix the shared root, not the one
  call site in the report.
- Decide the version impact now: additive is a minor, a fix is a patch, removing or renaming public API waits for
  the next major (record it in the plan, ship a deprecation instead).

## 2. Gates, in order

```bash
pnpm install
pnpm build              # first: workspace deps resolve types from dist/
pnpm lint
pnpm type-check
pnpm test               # queue needs Redis on 127.0.0.1:6379, or its suites skip
pnpm docs:check
pnpm docs:generate --check
pnpm example:generate --check   # when packages/cli/templates or the generator changed
```

- Read every exit code. A wrapper that prints output can hide a failure: capture `$?` (or `PIPESTATUS`) and stop
  on non-zero. Never chain a push or a release step after a check with `;`.
- A test that fails on `main` too is still a failure to explain, not to ignore: rerun it in isolation before
  calling it flaky.

## 3. Public API and generated files

- `packages/ui/src/__snapshots__/index.test.ts.snap` pins the ui root barrel. A diff there is a deliberate API
  change: update it (`pnpm test index -u`), run `pnpm docs:generate`, and say so in the commit.
- Never hand-edit `docs/exports.md`, `llms.txt`, `llms-full.txt`, `apps/example/**` or
  `packages/cli/src/commands/migrate/deprecations.json`. Change the source, then regenerate (`pnpm docs:generate`,
  `pnpm --filter @telamonjs/cli build && pnpm example:generate`, `pnpm --filter @telamonjs/ui deprecations`).
- A docs page changed: `pnpm docs:check`, and `pnpm docs:build` after `pnpm build` when the page renders previews.
- One fact lives in one place (table in `AGENTS.md`, "Changing docs").

## 4. Parallel work

For several independent changes, one git worktree per package or feature, never the shared checkout's branch:

1. Each worker runs only the gates of what it touched (build, type-check and tests of its package, plus docs
   checks if it touched docs). It commits on its own branch and never pushes.
2. The integrator merges the branches into one integration worktree, resolves conflicts, regenerates the
   generated files once, and runs the **full** gate sequence once.
3. One release for the whole batch.

## 5. Release

1. One changeset per changed package (`pnpm changeset`), with a user-facing summary: what the consumer can now do
   or what stops breaking, not how it was implemented.
2. `pnpm version-packages` (changesets plus `scripts/release/sync-version.mjs`, which stamps the ui version constant,
   the CLI's default ui range and the template pins).
3. Add an entry at the top of the root `CHANGELOG.md`: heading `## <pkg> <version>, ... (<date>)`, one bullet per
   package.
4. `pnpm install --frozen-lockfile`, `pnpm --filter @telamonjs/cli build`, `pnpm example:generate`,
   `pnpm docs:generate`, then the full gate sequence including the `--check` commands.
5. Commit `chore(release): version packages`.
6. Run the private-terms scan on the whole diff since `origin/main` (section 6). Push only when it is clean, in a
   separate command: `git push origin HEAD:main`.
7. CI runs on `main`; the Release workflow publishes every version missing from npm (trusted publishing, with
   provenance) and pushes the `@telamonjs/<pkg>@<version>` tags. Never publish from a local shell.
8. Verify: `gh run list` shows CI and Release green; `npm view @telamonjs/<pkg> version` shows the new version;
   the tarball URL answers 200. The registry can lag 5 to 20 minutes.
9. Only then tell the consumers (section 7).

A brand-new package cannot be published by CI until its first version exists on npm: the owner publishes a
`0.0.0` placeholder and enables trusted publishing for it. Ship the new dependency before the packages that
depend on it.

## 6. The repo is public

- No client, project, person or company names anywhere: code, tests, fixtures, docs, changesets, commit
  messages, branch names. Use generic examples (`access-entries`, `orders`, `Acme`).
- No tokens, keys, internal hostnames or private repository paths.
- Security fixes use neutral wording ("scope filter stays false inside an AND"), never "vulnerability",
  "bypass" or "exploit". Renaming a PR's head branch closes the PR.
- Before every push, scan the diff for the private terms list kept outside this repo (in the maintainer's own
  notes). Expected result: zero matches, and the push is conditional on that result.
- Commits here end with the `Co-Authored-By` trailer the session gives. Other repositories have their own rule.

## 7. Requests from consumer apps

Consumer apps (sessions in other repositories) ask for framework changes by message, with the package, what is
missing, why, evidence and a minimal example.

1. Acknowledge, then restate the request in generic terms: the fix belongs to the framework, not to that app.
2. Check the evidence in the installed version (`node_modules/@telamonjs/<pkg>/dist/**/*.d.ts`) and in the source.
3. TDD in a worktree, changeset, the release flow above.
4. When npm shows the version, reply to the requesting session with the exact versions and what to change in the
   app (for example "replace `insertOnly` with `readOnly`, regenerate, delete the local workaround"). Other apps
   affected by the change get a short note too.
5. Gaps found but not fixed go into the backlog with the evidence, so the next round starts from facts.

## 8. Before you finish

Report the real output of the gates you ran, what was published (or not) and what is pending. Leave the shared
checkout on `main`, remove finished worktrees and delete merged branches.
