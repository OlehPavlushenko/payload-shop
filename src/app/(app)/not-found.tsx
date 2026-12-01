// 404 page: "page not found" message and a link home (Next.js not-found.tsx, ui/button).
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="container py-28">
      <div className="prose max-w-none">
        <h1 style={{ marginBottom: 0 }}>404</h1>
        <p className="mb-4">Сторінку не знайдено.</p>
      </div>
      <Button asChild variant="default">
        <Link href="/">На головну</Link>
      </Button>
    </div>
  )
}
