---
paths:
  - src/components/admin/**
  - src/lib/admin/**
  - src/access/**
  - src/collections/**/endpoints*
---

<!-- Admin rules: roles, menu, views, admin look. Loaded when admin components, menu, access or endpoints are opened. -->

# Admin

- Roles (src/access/roles.ts): admin «Власник», manager «Менеджер», editor «Контент-менеджер», developer «Розробник»,
  tester «Тестувальник». Use can(user, job) / allow(job) / allowField(job); the old adminOnly / isAdmin mean owner only.
- A view / list reading with overrideAccess checks the role itself and renders components/admin/NoAccess
  (template components/admin/ui/AdminPage). Payload opens a collection's list to anyone with any read access.
- Menu = ONE list lib/admin/menu (ShopNav, Settings and plugins/adminLayout read it); a new link gets a `job`.
- After adding admin components: `pnpm payload generate:importmap`; new views need a dev server restart.
  Payload folds the menu at ≤ 1440 px — shoot the admin at 1680.
- Order data changes only through OrderPanel (form fields read-only). ValidationError with `req.t` and labels → Ukrainian.
- Shared: lib/api.server (fail, jsonBody, routeId), lib/admin/format (uahWhole / uahExact, kyivTime), op-* classes.
- No browser windows (window.confirm / alert / prompt — the user: «страшне»): ask with components/admin/ui/askConfirm
  (the op-dialog look). Reloading or leaving an edit form on purpose goes through ui/useLeaveQuietly (else the
  browser's «leave the page?» shows: our beforeunload guards and Payload's «modified» flag).
- Keep docs/ADMIN-GUIDE.md (rendered at /admin/help) in step when the admin changes.
