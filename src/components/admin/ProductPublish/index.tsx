'use client'
// The product form's publish button (collections/Products admin.components.edit.PublishButton): Payload's own
// PublishButton with an honest label — «Опублікувати» for a product not on the site yet, «Опублікувати зміни» when
// there is something new, «Усе вже на сайті» when nothing is left to publish — and the variants table saved first:
// with unsaved rows (components/admin/VariantsEditor/bridge) a click saves them, takes the product fields the save
// changed into the form (so publishing doesn't write the old ones back) and then publishes. A product that misses what
// publishing needs (ProductStatus/readiness: photo, price, category) is not sent: one message «Щоб опублікувати,
// додайте: …», the fields outlined and the first one in view (instead of Payload's «Наступні поля невірні»). After a
// publish the generic «Збережено.» toast becomes «Опубліковано — товар на сайті.» (the save's lastUpdateTime change).
// Client component: @payloadcms/ui PublishButton, toast, useDocumentInfo, useForm, useFormModified.
import { PublishButton, toast, useDocumentInfo, useForm, useFormModified } from '@payloadcms/ui'
import React, { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

import { ADD_WORD, goTo, markMissing, unmarkFilled, useReadiness } from '../ProductStatus/readiness'
import { soleToast } from '../ui/soleToast'
import { variantsBridge } from '../VariantsEditor/bridge'

export function ProductPublish() {
  const { hasPublishedDoc, lastUpdateTime, unpublishedVersionCount } = useDocumentInfo()
  const modified = useFormModified()
  const { dispatchFields } = useForm()
  const box = useRef<HTMLDivElement>(null)
  const resuming = useRef(false)
  const busy = useRef(false)
  // When a publish was sent (ms): the next save of this document says «Опубліковано» instead of «Збережено.»
  const publishing = useRef(0)
  // This publish saved the variants table first: the toast says both
  const withVariants = useRef(false)
  const checks = useReadiness()
  // A field marked red after «Опублікувати» loses the mark as soon as it is filled
  useEffect(() => unmarkFilled(checks), [checks])
  useEffect(() => {
    if (!publishing.current || Date.now() - publishing.current > 60_000) return
    publishing.current = 0
    soleToast(
      withVariants.current
        ? 'Опубліковано — товар і варіанти на сайті.'
        : 'Опубліковано — товар на сайті.',
    )
    withVariants.current = false
  }, [lastUpdateTime])

  const label = !hasPublishedDoc
    ? 'Опублікувати'
    : modified || (unpublishedVersionCount ?? 0) > 0 || variantsBridge.dirty
      ? 'Опублікувати зміни'
      : 'Усе вже на сайті'

  const onClickCapture = async (e: React.MouseEvent) => {
    if (resuming.current) return
    const button = (e.target as HTMLElement).closest('button')
    if (!button || button.id !== 'action-save') return
    // A second click while the variants are being saved: ignored (one save, one publish)
    if (busy.current) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    // Not ready (an unsaved table with a priced row counts as the price): say what to add, show where
    const pricedTable = variantsBridge.dirty && variantsBridge.priced
    const missing = checks.filter(
      (c) => c.need && !c.ok && !(c.key === 'priceInUAH' && pricedTable),
    )
    if (missing.length) {
      e.preventDefault()
      e.stopPropagation()
      toast.error(
        `Щоб опублікувати, додайте: ${missing.map((c) => ADD_WORD[c.key] ?? c.label).join(', ')}.`,
      )
      // on another tab goTo opens «Основне» first, then the outlines land on fields that exist
      goTo(missing[0].key, () => markMissing(missing.map((c) => c.key)))
      return
    }
    publishing.current = Date.now()
    if (!variantsBridge.dirty || !variantsBridge.save) return
    e.preventDefault()
    e.stopPropagation()
    busy.current = true
    try {
      const product = await variantsBridge.save()
      if (!product) return
      withVariants.current = true
      // The form takes the saved fields now (flushSync: the publish below reads them), then publishes
      flushSync(() => {
        dispatchFields({ type: 'UPDATE', path: 'enableVariants', value: product.enableVariants })
        dispatchFields({ type: 'UPDATE', path: 'variantTypes', value: product.variantTypes })
        if (product.priceInUAH != null)
          dispatchFields({ type: 'UPDATE', path: 'priceInUAH', value: product.priceInUAH })
      })
      resuming.current = true
      box.current?.querySelector<HTMLButtonElement>('#action-save')?.click()
    } finally {
      resuming.current = false
      busy.current = false
    }
  }

  return (
    <div className="product-publish" onClickCapture={onClickCapture} ref={box}>
      <PublishButton label={label} />
    </div>
  )
}
