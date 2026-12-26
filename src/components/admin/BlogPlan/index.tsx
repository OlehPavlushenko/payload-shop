// «План блогу» (/admin/blog-plan, a custom view, job «content»): Claude writes blog drafts from a list of topics, a
// person reads and publishes. Loads the topics (collections/BlogTopics), the state of the posts they became, the
// planned publications (payload-jobs, task schedulePublish), the settings (global blog-plan) and why AI can't work
// now (lib/ai.server aiBlocked); the page itself is ./Board (client). Payload Local API, ui/AdminPage.
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { can } from '@/access/roles'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { aiBlocked } from '@/lib/ai.server'
import { MAX_WAITING, nextDraftDayShown } from '@/lib/blog/plan'

import { Board, type Row } from './Board'
import './index.scss'

type JobInput = { type?: string; doc?: { relationTo?: string; value?: string | number } }

export async function BlogPlanView(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  // The page shows NoAccess to the others: nothing is read for them
  if (!can(req.user, 'content'))
    return (
      <AdminPage job="content" props={props} title="План блогу">
        {null}
      </AdminPage>
    )
  const { payload } = req
  const [topics, plan, blocked, jobs] = await Promise.all([
    payload.find({
      collection: 'blog-topics',
      sort: ['createdAt', 'id'],
      limit: 1000,
      depth: 0,
      overrideAccess: true,
    }),
    payload.findGlobal({ slug: 'blog-plan', depth: 0, overrideAccess: true }),
    aiBlocked(payload),
    payload.find({
      collection: 'payload-jobs',
      where: {
        and: [{ taskSlug: { equals: 'schedulePublish' } }, { completedAt: { exists: false } }],
      },
      sort: 'waitUntil',
      limit: 200,
      depth: 0,
      overrideAccess: true,
    }),
  ])
  const postIds = topics.docs.map((t) => t.post).filter((p): p is number => typeof p === 'number')
  const [posts, categories] = await Promise.all([
    postIds.length
      ? payload.find({
          collection: 'posts',
          where: { id: { in: postIds } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
          select: { title: true, slug: true, _status: true },
        })
      : { docs: [] },
    payload.find({
      collection: 'categories',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    }),
  ])
  const postOf = new Map(posts.docs.map((p) => [p.id, p]))
  const categoryOf = new Map(categories.docs.map((c) => [c.id, c.title]))
  const plannedAt = new Map<number, { at: string; failed: boolean }>()
  for (const j of jobs.docs) {
    const input = j.input as JobInput | null
    const id = Number(input?.doc?.value)
    if (input?.doc?.relationTo === 'posts' && input.type !== 'unpublish' && j.waitUntil)
      // A later plan replaces one that failed
      if (!plannedAt.has(id) || plannedAt.get(id)?.failed)
        plannedAt.set(id, { at: j.waitUntil, failed: !!j.hasError })
  }

  const rows: Row[] = topics.docs.map((t) => {
    const post = typeof t.post === 'number' ? postOf.get(t.post) : undefined
    return {
      id: t.id,
      question: t.question,
      note: t.note ?? '',
      category: typeof t.category === 'number' ? (categoryOf.get(t.category) ?? '') : '',
      byAi: t.source === 'ai',
      group:
        t.status === 'written' ? (post?._status === 'published' ? 'published' : 'draft') : t.status,
      post: post
        ? {
            id: post.id,
            title: post.title,
            slug: post.slug ?? '',
            planned: plannedAt.get(post.id) ?? null,
          }
        : null,
    }
  })
  const waiting = rows.filter((r) => r.group === 'draft' && r.post).length

  return (
    <AdminPage
      actions={
        <Link className="op-btn" href="/admin/collections/posts">
          Усі статті
        </Link>
      }
      className="blog-plan"
      job="content"
      props={props}
      subtitle="ШІ бере тему з черги, пише чернетку з обкладинкою й товарами та повідомляє в Telegram. На сайті стаття зʼявляється лише після того, як її прочитає й опублікує людина."
      title="План блогу"
    >
      <Board
        blocked={blocked}
        enabled={!!plan.enabled}
        full={waiting >= MAX_WAITING}
        jobsOff={process.env.JOBS_OFF === '1'}
        lastError={plan.lastError ?? ''}
        nextDay={nextDraftDayShown(
          plan.perWeek,
          plan.lastRunAt ? new Date(plan.lastRunAt) : null,
          new Date(),
        )}
        perWeek={plan.perWeek ?? '1'}
        rows={rows}
      />
    </AdminPage>
  )
}
