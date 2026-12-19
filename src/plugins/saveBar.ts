// One save bar in every edit form: adds components/admin/SaveBar («Незбережені зміни · Скасувати · Зберегти», pinned
// to the bottom while the form has changes) before the document controls of each collection and global. Runs after
// the other plugins, so the ecommerce and form-builder collections get it too. Not for orders: their form fields are
// read-only, an order changes only through OrderPanel and its endpoints. Not for autosaved drafts (products, pages,
// posts…): the form saves itself within a second or two, so the bar would flash and vanish, and «Скасувати» would
// have nothing left to undo; their «Опублікувати зміни» stays in the sticky header. Payload Plugin.
import type { CollectionConfig, Config, GlobalConfig, Plugin } from 'payload'

const SAVE_BAR = '@/components/admin/SaveBar#SaveBar'
const SKIP = new Set(['orders'])

const autosaves = (c: CollectionConfig | GlobalConfig) =>
  typeof c.versions === 'object' &&
  typeof c.versions.drafts === 'object' &&
  !!c.versions.drafts.autosave

export const saveBar: Plugin = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map((c) =>
    SKIP.has(c.slug) || autosaves(c)
      ? c
      : {
          ...c,
          admin: {
            ...c.admin,
            components: {
              ...c.admin?.components,
              edit: {
                ...c.admin?.components?.edit,
                beforeDocumentControls: [
                  ...(c.admin?.components?.edit?.beforeDocumentControls ?? []),
                  SAVE_BAR,
                ],
              },
            },
          },
        },
  ),
  globals: (config.globals ?? []).map((g) =>
    autosaves(g)
      ? g
      : {
          ...g,
          admin: {
            ...g.admin,
            components: {
              ...g.admin?.components,
              elements: {
                ...g.admin?.components?.elements,
                beforeDocumentControls: [
                  ...(g.admin?.components?.elements?.beforeDocumentControls ?? []),
                  SAVE_BAR,
                ],
              },
            },
          },
        },
  ),
})
