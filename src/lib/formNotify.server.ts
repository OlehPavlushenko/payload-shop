// A message from a site form («Напишіть нам» on /contact and other form-builder forms) reaches the managers'
// Telegram at once: the form's title, every filled field and a button to the message in the admin. An afterChange
// hook for the form builder's form-submissions (plugins/index.ts). Uses lib/notify.server and utilities/getURL.
import type { CollectionAfterChangeHook } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'

import { notify } from './notify.server'

export const formSubmissionNotify: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create') return doc
  const form =
    typeof doc.form === 'object' && doc.form
      ? doc.form
      : await req.payload
          .findByID({ collection: 'forms', id: doc.form, depth: 0, overrideAccess: true })
          .catch(() => null)
  const rows = ((doc.submissionData ?? []) as { field: string; value: string }[]).map(
    ({ field, value }): [string, string] => {
      const def = (form?.fields ?? []).find((f: { name?: string }) => f.name === field) as
        { label?: string } | undefined
      return [def?.label || field, String(value ?? '').slice(0, 600)]
    },
  )
  void notify(req.payload, null, {
    title: `✉️ Повідомлення з сайту${form?.title ? ` · ${form.title}` : ''}`,
    lines: rows,
    buttons: [
      ['Відкрити в адмінці', `${getServerSideURL()}/admin/collections/form-submissions/${doc.id}`],
    ],
  })
  return doc
}
