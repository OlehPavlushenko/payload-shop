// Media: renders an uploaded Media document as an image (./Image) or a video (./Video), optionally wrapped in a tag.
// With `fill` the wrapper covers the same box as the image (absolute inset-0), so next/image gets a positioned parent.
import React, { Fragment } from 'react'

import { cn } from '@/utilities/cn'

import type { Props } from './types'

import { Image as MediaImage } from './Image'
import { Video } from './Video'

export const Media: React.FC<Props> = (props) => {
  const { className, fill, htmlElement = 'div', resource } = props

  const isVideo = typeof resource === 'object' && resource?.mimeType?.includes('video')
  const Tag: React.ElementType = htmlElement || Fragment

  return (
    <Tag
      {...(htmlElement !== null
        ? {
            className: fill ? cn('absolute inset-0', className) : className,
          }
        : {})}
    >
      {isVideo ? <Video {...props} /> : <MediaImage {...props} />}
    </Tag>
  )
}
