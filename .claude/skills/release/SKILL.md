---
name: release
description: Cut a payload-shop release (version bump, tag) for clients' VPS updates. Only when the user typed /release or asked for a release.
argument-hint: "patch|minor|major"
---

<!-- Release runbook: scripts/release.mjs → tag → deploy/update.sh <tag> on a client VPS. -->

# /release

1. `/check` must be green on HEAD, and `pnpm test:smoke:clients` (the storefront of every other client).
2. `pnpm release $ARGUMENTS --trailer "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` (patch = fixes,
   minor = features, major = a change a client must act on).
3. Show the new version and the tag; push the commit and the tag only after the user says yes.
4. Clients update with `deploy/update.sh <tag>` (see /deploy and deploy/README).

## Gotchas

- *.sh files must stay LF (.gitattributes) — a CRLF update.sh fails on the VPS.
- A release with a migration: say so in the release notes; clients' update.sh runs `pnpm migrate` before the swap.
- Never push the tag before the user says yes.
