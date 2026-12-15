// «Довідка» in the admin (/admin/help, a custom view, every staff role): the guide for managers, content managers
// and the owner — docs/ADMIN-GUIDE.md read on the server and shown as a page with its contents on the side, so the
// file in the repository and the page are one text. The guide's own simple Markdown (## / ### headings, «- » and
// «1. » lists with indented continuation lines, paragraphs, **bold**, `code`, [links](/admin/…)) is rendered here
// (lib/admin/guide). Server component; ../ui/AdminPage, node:fs; styles ./index.scss.
import type { AdminViewServerProps } from 'payload'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import React from 'react'

import { parseGuide, type Inline, type GuideBlock } from '@/lib/admin/guide'

import { AdminPage } from '../ui/AdminPage'
import './index.scss'

const GUIDE = path.join(process.cwd(), 'docs', 'ADMIN-GUIDE.md')

function Text({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'bold' ? (
          <b key={i}>{p.text}</b>
        ) : p.kind === 'code' ? (
          <code key={i}>{p.text}</code>
        ) : p.kind === 'link' ? (
          <a href={p.href} key={i}>
            {p.text}
          </a>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  )
}

function Block({ b }: { b: GuideBlock }) {
  if (b.kind === 'h2')
    return (
      <h2 id={b.id}>
        <Text parts={b.text} />
      </h2>
    )
  if (b.kind === 'h3')
    return (
      <h3>
        <Text parts={b.text} />
      </h3>
    )
  if (b.kind === 'p')
    return (
      <p>
        <Text parts={b.text} />
      </p>
    )
  const Tag = b.kind === 'ol' ? 'ol' : 'ul'
  return (
    <Tag>
      {b.items.map((it, i) => (
        <li key={i}>
          <Text parts={it} />
        </li>
      ))}
    </Tag>
  )
}

export async function Help(props: AdminViewServerProps) {
  const source = await readFile(GUIDE, 'utf8').catch(() => '')
  const guide = parseGuide(source)
  const sections = guide.blocks.filter(
    (b): b is Extract<GuideBlock, { kind: 'h2' }> => b.kind === 'h2',
  )
  return (
    <AdminPage
      className="shop-help"
      job="staff"
      props={props}
      subtitle="Що де лежить і як зробити щоденні справи"
      title={guide.title || 'Довідка'}
    >
      {guide.blocks.length ? (
        <div className="shop-help__body">
          <nav aria-label="Зміст" className="shop-help__toc">
            <b>Зміст</b>
            {sections.map((s) => (
              <a href={`#${s.id}`} key={s.id}>
                <Text parts={s.text} />
              </a>
            ))}
          </nav>
          <article className="shop-help__text">
            {guide.blocks.map((b, i) => (
              <Block b={b} key={i} />
            ))}
          </article>
        </div>
      ) : (
        <div className="orders-list__card orders-list__empty">
          <b>Довідку не знайдено</b>
          <span>Файл docs/ADMIN-GUIDE.md відсутній на сервері.</span>
        </div>
      )}
    </AdminPage>
  )
}
