// schema.org structured data as <script type="application/ld+json"> (one object or several); «<» escaped so the
// text can't close the script. Server component; builders in lib/seo.
import React from 'react'

export function JsonLd({ data }: { data: object | object[] }) {
  const list = Array.isArray(data) ? data : [data]
  return (
    <>
      {list.map((d, i) => (
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }}
          key={i}
          type="application/ld+json"
        />
      ))}
    </>
  )
}
