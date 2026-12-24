---
paths:
  - src/app/**/globals.css
  - "**/*.css"
  - "**/*.scss"
  - src/themes/**
---

<!-- CSS / Tailwind rules and traps. Loaded when a stylesheet or theme file is opened. -->

# CSS, Tailwind, theme

- Turbopack may keep serving an old globals.css (seen 2026-12-04, even after a restart): stop the dev server,
  delete .next/dev, start again. Check the served rule, not only the source.
- Tailwind classes in their canonical form (the IntelliSense «suggestCanonicalClasses» hints): `pnpm tw:canonical`
  lists, `pnpm tw:canonical --write` rewrites (Tailwind's own canonicalizer; kept only when the CSS is the same).
  Keep @tailwindcss/postcss and tailwindcss on the SAME version (both 4.3.5 since 2026-12-10). The template pinned
  the PostCSS plugin to 4.1.18 while IntelliSense used 4.3.5: classes only the newer one knows (@container-size,
  scrollbar-none) silently produced no CSS (InfoVisual drawings blew up). The script checks replacements against the
  build version. When upgrading Tailwind: compile globals.css before / after and compare the selectors, then smoke + visual-qa.
- No apostrophes in CSS comments in globals.css: Tailwind's parser then silently drops the rule that follows
  (seen 2026-12-04 with «product's»). Check the served CSS when a new rule doesn't apply.
- Theme variables, not hex: --primary, --heading, --brand (drawings), --brand-ink (drawings, accent text on a
  tinted background: --primary there fails the contrast check, `pnpm test:smoke a11y`), --ink (dark panels), --cream;
  buttons rounded-[var(--btn-radius)], not --radius. Layout variants = attributes on <html> (lib/theme THEME_ATTRS),
  styled at the end of globals.css on hook classes. The storefront is light-only.
- Turbopack panic «exit code 0xc0000142» on a .scss = a Windows spawn failure cached by Turbopack: stop, delete .next/dev.
- No prettier-plugin-tailwindcss: it cut the spaces in `${on ? ' is-x' : ''}` class strings (2026-12-15).
- Small parts that must stay 8 px whatever the theme's radius (tooltips, thumbnails, steppers): `rounded-tight`
  (globals.css --radius-tight), not `rounded-[8px]` — VS Code's Tailwind hint offers rounded-xl there, which follows
  the theme radius (+4 px). Prefer canonical classes (`aspect-16/10`, `min-h-80`) over arbitrary values.
