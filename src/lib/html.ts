// Escaping text for HTML (e-mails, Telegram's HTML parse mode, generated pages): & < > " become entities.
// No imports; safe on the server and in the browser.

/** Any value as HTML-safe text (null/undefined → ''). */
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  )
