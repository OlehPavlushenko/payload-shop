---
name: handoff
description: End a payload-shop work session so the next session starts with full context — mark the ROADMAP work queue, move closed items to the archive, note new features in docs/FEATURES.md, commit, and write the next steps. Run when the user types /handoff or says the session ends / starts a new one.
---

<!-- Session hand-off: context lives in files (ROADMAP, FEATURES, CLAUDE.md), not in the chat. -->

# /handoff

1. docs/ROADMAP.md «Work queue»: tick what is done (one line each, what the user got), add what is open or waits for
   the user's decision. Move `[x]` items older than a week to docs/roadmap-done.md (dated heading). Keep the queue ≤ ~60 lines.
2. docs/FEATURES.md: a line for each new feature / changed behaviour (feature → files → how to check).
3. A new rule or trap learned → the matching .claude/rules/<topic>.md (or the CLAUDE.md core if it is global).
4. `git status` clean: commit (Ukrainian message, Co-Authored-By line). Don't push unless asked.
5. Answer in Russian: what was done, what is pushed / deployed or not, and «Наступна сесія: …» — 3–5 lines to paste.

## Gotchas

- ROADMAP keeps CRLF line endings — edit it with a script that preserves them, or the whole file shows as changed.
- docs/market/ai-books-coloring.md is the user's own untracked note — don't commit or delete it.
- Don't push in /handoff; the user says «го пуш і деплой» separately.
