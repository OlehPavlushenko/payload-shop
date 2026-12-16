// Content pages (collections/Pages slugs) that stay out of search: service screens a buyer reaches only after an
// action. They get robots noindex,follow (app/(app)/[slug]), are left out of the sitemap and of scripts/seo-regenerate
// (no point writing Google texts for them). Plain TypeScript, no imports — the script reads it too.
export const NOINDEX_PAGES: readonly string[] = ['thank-you']
