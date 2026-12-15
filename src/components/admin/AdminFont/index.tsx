// Inter for the whole admin (admin.components.providers, so the login page gets it too): loaded by next/font
// (self-hosted at build time, no requests to Google from the browser) and handed to the admin styles as
// --admin-font (src/app/(payload)/custom.scss puts it first in --font-body).
'use client'

import { Inter } from 'next/font/google'
import React from 'react'

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

export function AdminFont({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <style>{`:root{--admin-font:${inter.style.fontFamily};}`}</style>
      {children}
    </>
  )
}
