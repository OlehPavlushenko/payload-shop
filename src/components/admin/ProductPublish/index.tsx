'use client'
// The product form's publish button (collections/Products admin.components.edit.PublishButton): Payload's own
// PublishButton with an honest label — «Опублікувати» for a product not on the site yet, «Опублікувати зміни» when
// there is something new, «Усе вже на сайті» when nothing is left to publish — and the variants table saved first:
// with unsaved rows (components/admin/VariantsEditor/bridge) a click saves them, takes the product fields the save
// changed into the form (so publishing doesn't write the old ones back) and then publishes.
// Client component: @payloadcms/ui PublishButton, useDocumentInfo, useForm, useFormModified.
import { PublishButton, useDocumentInfo, useForm, useFormModified } from '@payloadcms/ui'
import React, { useRef } from 'react'
import { flushSync } from 'react-dom'

import { variantsBridge } from '../VariantsEditor/bridge'

export function ProductPublish() {
  const { hasPublishedDoc, unpublishedVersionCount } = useDocumentInfo()
  const modified = useFormModified()
  const { dispatchFields } = useForm()
  const box = useRef<HTMLDivElement>(null)
  const resuming = useRef(false)
  const busy = useRef(false)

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
    if (!variantsBridge.dirty || !variantsBridge.save) return
    e.preventDefault()
    e.stopPropagation()
    busy.current = true
    try {
      const product = await variantsBridge.save()
      if (!product) return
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
