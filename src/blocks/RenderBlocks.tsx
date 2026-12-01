// Renders a page's `layout` blocks by blockType. The storefront section blocks (hero slider, trust bar,
// category tiles, product lists, brands, features, category list, posts, FAQ) set their own spacing and
// full-width bands; the template's older blocks get the usual vertical margin.
import { ArchiveBlock } from '@/blocks/ArchiveBlock/Component'
import { BannerBlock } from '@/blocks/Banner/Component'
import { BrandsBlock } from '@/blocks/Brands/Component'
import { CallToActionBlock } from '@/blocks/CallToAction/Component'
import { CarouselBlock } from '@/blocks/Carousel/Component'
import { CategoryListBlock } from '@/blocks/CategoryList/Component'
import { CategoryTilesBlock } from '@/blocks/CategoryTiles/Component'
import { ContentBlock } from '@/blocks/Content/Component'
import { FaqBlock } from '@/blocks/Faq/Component'
import { FormBlock } from '@/blocks/Form/Component'
import { HeroSliderBlock } from '@/blocks/HeroSlider/Component'
import { ImageFeaturesBlock } from '@/blocks/ImageFeatures/Component'
import { MediaBlock } from '@/blocks/MediaBlock/Component'
import { PostsListBlock } from '@/blocks/PostsList/Component'
import { ProductListBlock } from '@/blocks/ProductList/Component'
import { ThreeItemGridBlock } from '@/blocks/ThreeItemGrid/Component'
import { TrustBarBlock } from '@/blocks/TrustBar/Component'
import { toKebabCase } from '@/utilities/toKebabCase'
import React, { Fragment } from 'react'

import type { Page } from '../payload-types'

const blockComponents = {
  archive: ArchiveBlock,
  banner: BannerBlock,
  carousel: CarouselBlock,
  content: ContentBlock,
  cta: CallToActionBlock,
  formBlock: FormBlock,
  mediaBlock: MediaBlock,
  threeItemGrid: ThreeItemGridBlock,
}

const sectionComponents = {
  heroSlider: HeroSliderBlock,
  trustBar: TrustBarBlock,
  categoryTiles: CategoryTilesBlock,
  productList: ProductListBlock,
  brands: BrandsBlock,
  imageFeatures: ImageFeaturesBlock,
  categoryList: CategoryListBlock,
  postsList: PostsListBlock,
  faq: FaqBlock,
}

// Spacing like the Loyalty theme (globals.css .sec): flush blocks sit edge to edge (hero slider, trust bar),
// bands have their own background and padding on both sides, the rest get the section gap below.
function sectionClass(block: Page['layout'][0]): string {
  if (block.blockType === 'heroSlider' || block.blockType === 'trustBar') return 'sec sec--flush'
  if (block.blockType === 'productList' && 'layout' in block && block.layout === 'banner')
    return 'sec sec--band bg-secondary'
  return 'sec'
}

export const RenderBlocks: React.FC<{
  blocks: Page['layout'][0][]
}> = (props) => {
  const { blocks } = props

  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    return (
      <Fragment>
        {blocks.map((block, index) => {
          const { blockName, blockType } = block

          if (blockType && blockType in sectionComponents) {
            const Section = sectionComponents[blockType as keyof typeof sectionComponents]
            return (
              <div
                className={sectionClass(block)}
                data-section={blockType}
                id={blockName ? toKebabCase(blockName) : undefined}
                key={block.id ?? index}
              >
                {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
                {/* @ts-ignore - each component takes its own block type */}
                <Section {...block} />
              </div>
            )
          }

          if (blockType && blockType in blockComponents) {
            const Block = blockComponents[blockType as keyof typeof blockComponents]

            if (Block) {
              return (
                <div className="my-16" data-section={blockType} key={index}>
                  {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
                  {/* @ts-ignore - weird type mismatch here */}
                  <Block id={toKebabCase(blockName!)} {...block} />
                </div>
              )
            }
          }
          return null
        })}
      </Fragment>
    )
  }

  return null
}
