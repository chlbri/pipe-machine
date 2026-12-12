# Test libraries — last report

Generated: 2026-12-12T01:05:58.624Z

Results directory: `/tmp/test-libs-rf5FKz`

**Summary:** 1 libraries · 0 PASS · 0 PASS_WITH_WARNINGS · 1 FAIL

This file is deleted and rewritten on every `test-libs` run.

| Library               | npm  | yarn | pnpm | bun  | Warnings | Verdict |
| --------------------- | ---- | ---- | ---- | ---- | -------- | ------- |
| @bemedev/pipe-machine | PASS | FAIL | PASS | PASS | —        | FAIL    |

## Warnings

None.

## Failures

- `yarn/install` — . import -> ERR_MODULE_NOT_FOUND
  - Applies to: `@bemedev/pipe-machine`
  - `Cannot find package '@bemedev/pipe-machine' imported from /private/tmp/test-libs-rf5FKz/bemedev-pipe-machine/work/yarn/check.mjs`
- `yarn/install` — . require -> MODULE_NOT_FOUND
  - Applies to: `@bemedev/pipe-machine`
  - `Cannot find module '@bemedev/pipe-machine' Require stack:
- /private/tmp/test-libs-rf5FKz/bemedev-pipe-machine/work/yarn/check.mjs`
- `yarn/install` — install failed
  - Applies to: `@bemedev/pipe-machine`
- `yarn/install` — package not in node_modules
  - Applies to: `@bemedev/pipe-machine`
