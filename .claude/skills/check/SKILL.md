---
name: check
description: payload-shop «ready to commit / to deploy» check — typecheck, lint, int tests, smoke, then the code-review agent on the diff and visual-qa when something visible changed. Run when the user types /check, and before every push / deploy.
---

<!-- The project's one verification routine (CLAUDE.md «Done means checked»). -->

# /check

Run in order; stop at the first red step, fix it, start again from that step.

1. `pnpm -s typecheck`
2. `pnpm -s lint` — 0 errors (warnings are the max-lines list, fine).
3. `pnpm -s test:int` and `pnpm -s test:discounts` (the engine's worked examples, node:test, ~1 s)
4. `pnpm test:smoke` (~5 min, production build in .next/smoke beside `pnpm dev`; run it in the background and don't
   edit src until its build has finished). `SMOKE_SKIP_BUILD=1` only when src didn't change since the last build.
   A single failure: read the error and the screenshot in data/smoke/results; re-run once to tell flaky from real.
5. Agent `code-review` on the unpushed range (`git log origin/main-new..HEAD`), skipping format-only commits.
6. Agent `visual-qa` when pages / components / CSS changed (360 / 402 / 768 / 1440), `checkout-review` when the buy path changed.

Report in Russian: one line per step (passed / failed + what), the findings you fixed, what is left.

## Gotchas

- Smoke teardown fails the run if the dev DB's orders / users changed — someone used the dev shop meanwhile, not a bug.
- page builder smoke can time out once under load; a re-run that passes = flaky.
- Low disk on C: (temp, Playwright) makes builds fail with odd errors — check free space first.
