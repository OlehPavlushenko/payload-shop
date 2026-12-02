// Sets the storefront theme before the first paint: always light (a stored choice is ignored; the key is left
// alone, the admin may share it).
import Script from 'next/script'
import React from 'react'

import { defaultTheme } from '../shared'

export const InitTheme: React.FC = () => {
  return (
    // eslint-disable-next-line @next/next/no-before-interactive-script-outside-document
    <Script
      dangerouslySetInnerHTML={{
        // The storefront is light for everyone (the dark styles stay in the CSS for a later option)
        __html: `document.documentElement.setAttribute('data-theme', '${defaultTheme}');
  `,
      }}
      id="theme-script"
      strategy="beforeInteractive"
    />
  )
}
