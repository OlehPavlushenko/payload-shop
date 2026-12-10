// The <html> attributes the theme's layout variants use (lib/theme themeAttrs sets them, globals.css styles them).
// Its own file with no imports, so the storefront's live-preview listener (components/ThemePreview) doesn't pull the
// theme presets and the editor's labels into every buyer's JS.

/** The <html> attributes the layout variants use (the preview resets all of them). */
export const THEME_ATTRS = ['data-header', 'data-card', 'data-product', 'data-footer'] as const
