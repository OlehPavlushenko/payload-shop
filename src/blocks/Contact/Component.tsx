// Contact block (the theme's main-contact): the store's phone, email, address and hours with round icons and
// social links (Footer global), a photo under them (or a drawn chat, components/InfoVisual); the form «Напишіть нам» in a card beside them (stacked
// on phones). The form is a form-builder form read here with the Local API (forms are admin-only to read)
// and sent by ./ContactForm. Uses getCachedGlobal, components/Media and lucide-react.
import configPromise from '@payload-config'
import {
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Send,
  Youtube,
  Store,
} from 'lucide-react'
import { getPayload } from 'payload'
import React from 'react'

import { InfoVisual, isInfoVisual } from '@/components/InfoVisual'
import { Media } from '@/components/Media'
import type { ContactBlock as Props, Footer, Form } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { Paragraphs } from '../shared/Paragraphs'
import { ContactForm } from '../lazy'
import type { ContactField } from './ContactForm'

const socialIcons = {
  etsy: Store,
  facebook: Facebook,
  instagram: Instagram,
  telegram: Send,
  tiktok: Music2,
  viber: MessageCircle,
  youtube: Youtube,
} as const

async function loadForm(form: Props['form']): Promise<Form | null> {
  if (form && typeof form === 'object') return form as Form
  if (!form) return null
  const payload = await getPayload({ config: configPromise })
  return payload
    .findByID({ collection: 'forms', id: form, depth: 0, overrideAccess: true })
    .catch(() => null)
}

export async function ContactBlock({ text, image, formHeading, form, visual }: Props) {
  const [footer, formDoc] = await Promise.all([
    getCachedGlobal('footer', 0)() as Promise<Footer>,
    loadForm(form),
  ])
  const c = footer.contacts ?? {}
  const items = [
    c.phone && {
      icon: Phone,
      label: 'Телефон',
      value: c.phone,
      href: `tel:${c.phone.replace(/[^\d+]/g, '')}`,
    },
    c.email && { icon: Mail, label: 'Email', value: c.email, href: `mailto:${c.email}` },
    c.address && { icon: MapPin, label: 'Адреса', value: c.address },
    c.hours && { icon: Clock, label: 'Години роботи', value: c.hours },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href?: string }[]

  const fields: ContactField[] = (formDoc?.fields ?? []).flatMap((f) =>
    f.blockType === 'text' || f.blockType === 'email' || f.blockType === 'textarea'
      ? [
          {
            type: f.blockType,
            name: f.name,
            label: f.label ?? f.name,
            required: !!f.required,
            width: 'width' in f ? (f.width ?? null) : null,
          },
        ]
      : [],
  )

  return (
    <section className="container">
      <div className="grid gap-12 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div className="grid content-start gap-6 lg:sticky lg:top-6 lg:self-start">
          <Paragraphs className="space-y-4 text-foreground" text={text} />
          <ul className="grid gap-4">
            {items.map(({ icon: Icon, label, value, href }) => (
              <li className="flex items-start gap-3" key={label}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-heading">
                  <Icon aria-hidden className="size-4" strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-xs text-muted-foreground">{label}</span>
                  {href ? (
                    <a className="text-heading hover:text-primary" href={href}>
                      {value}
                    </a>
                  ) : (
                    <span className="text-heading">{value}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {!!footer.socials?.length && (
            <ul className="flex gap-2">
              {footer.socials.map((s) => {
                const Icon = socialIcons[s.platform]
                return (
                  <li key={s.id ?? s.platform}>
                    <a
                      aria-label={s.platform}
                      className="flex size-10 items-center justify-center rounded-full border text-heading transition-colors hover:border-primary hover:text-primary"
                      href={s.url}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <Icon className="size-3.5" />
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
          {/* The drawing is hidden on phones: its labels shrank to 6–7 px there */}
          {isInfoVisual(visual) ? (
            <div className="relative mt-6 aspect-4/3 overflow-hidden rounded-lg bg-muted max-sm:hidden">
              <InfoVisual kind={visual} />
            </div>
          ) : (
            image &&
            typeof image === 'object' && (
              <div className="relative mt-6 aspect-4/3 overflow-hidden rounded-lg bg-muted">
                <Media
                  fill
                  imgClassName="object-cover"
                  resource={image}
                  size="(min-width: 1024px) 40vw, 100vw"
                />
              </div>
            )
          )}
        </div>
        {formDoc && (
          <ContactForm
            fields={fields}
            formId={formDoc.id}
            heading={formHeading || 'Напишіть нам'}
            submitLabel={formDoc.submitButtonLabel || 'Надіслати'}
          />
        )}
      </div>
    </section>
  )
}
