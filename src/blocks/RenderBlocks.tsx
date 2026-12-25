// Renders a page's (or a category's) `layout` blocks by blockType. The storefront section blocks (page
// header, hero slider, trust bar, category tiles, product lists, brands, features, image + text, stats,
// timeline, promo grid, text, reviews, contact, category list/index, posts, FAQ; the landing blocks: offer hero,
// comparison, invite a friend, sign-up form, self-check, savings calculator, formats, welcome +
// ranks, mentor, who it suits) get the theme's section
// rhythm (.sec, or a band with the block's `background`) and rise into view on scroll (components/Reveal); the
// template's older blocks get a plain margin. A quiz teaser and a set builder next to each other share one row
// (5 : 7 on desktop, stacked on phones; `paired` makes both compact).
// A/B tests (lib/ab.server getAb): a section only in A or only in B of a running test carries data-ab="<test>:<a|b>"
// (B hidden by globals.css until the head script picks B); a B-only section of a test that isn't running is left out.
// Every section carries data-block="<block id>" (the theme editor's page builder scrolls the preview to it).
// `rev` (a page in draft mode: the draft's updatedAt) wraps each section in components/ThemePreview BuilderSlot, so the
// page builder's preview can swap one edited section in place (components/ThemePreview/renderSection).
import { ArchiveBlock } from '@/blocks/ArchiveBlock/Component'
import { BannerBlock } from '@/blocks/Banner/Component'
import { BrandsBlock } from '@/blocks/Brands/Component'
import { CallToActionBlock } from '@/blocks/CallToAction/Component'
import { CarouselBlock } from '@/blocks/Carousel/Component'
import { CategoryListBlock } from '@/blocks/CategoryList/Component'
import { CategoryIndexBlock } from '@/blocks/CategoryIndex/Component'
import { CategoryTilesBlock } from '@/blocks/CategoryTiles/Component'
import { ContactBlock } from '@/blocks/Contact/Component'
import { ContentBlock } from '@/blocks/Content/Component'
import { FaqBlock } from '@/blocks/Faq/Component'
import { FormBlock } from '@/blocks/lazy'
import { HeroSliderBlock } from '@/blocks/HeroSlider/Component'
import { ImageFeaturesBlock } from '@/blocks/ImageFeatures/Component'
import { ImageTextBlock } from '@/blocks/ImageText/Component'
import { isInfoVisual } from '@/blocks/shared/infoVisual'
import { MediaBlock } from '@/blocks/MediaBlock/Component'
import { PageHeaderBlock } from '@/blocks/PageHeader/Component'
import { PostsListBlock } from '@/blocks/PostsList/Component'
import { ProductListBlock } from '@/blocks/ProductList/Component'
import { ForYouBlock } from '@/blocks/ForYou/Component'
import { SaleProductsBlock } from '@/blocks/SaleProducts/Component'
import { PromoGridBlock } from '@/blocks/PromoGrid/Component'
import { ReviewsWallBlock } from '@/blocks/ReviewsWall/Component'
import { RichTextSection } from '@/blocks/RichTextBlock/Component'
import { StatsBlock } from '@/blocks/Stats/Component'
import { StoriesBlock } from '@/blocks/Stories/Component'
import { ShortVideosBlock } from '@/blocks/ShortVideos/Component'
import { QuizTeaserBlock } from '@/blocks/QuizTeaser/Component'
import { BundleTeaserBlock } from '@/blocks/BundleTeaser/Component'
import { BeforeAfterBlock } from '@/blocks/BeforeAfter/Component'
import { ComparisonBlock } from '@/blocks/Comparison/Component'
import { InviteBlock } from '@/blocks/Invite/Component'
import { LeadFormBlock } from '@/blocks/LeadForm/Component'
import { OfferHeroBlock } from '@/blocks/OfferHero/Component'
import { SelfCheckBlock } from '@/blocks/SelfCheck/Component'
import { SavingsCalcBlock } from '@/blocks/SavingsCalc/Component'
import { FormatsBlock } from '@/blocks/Formats/Component'
import { LadderBlock } from '@/blocks/Ladder/Component'
import { MentorBlock } from '@/blocks/Mentor/Component'
import { FitCheckBlock } from '@/blocks/FitCheck/Component'
import { TimelineBlock } from '@/blocks/Timeline/Component'
import { ThreeItemGridBlock } from '@/blocks/ThreeItemGrid/Component'
import { TrustBarBlock } from '@/blocks/TrustBar/Component'
import { Reveal } from '@/components/Reveal'
import { BuilderSlot } from '@/components/ThemePreview/sections'
import { toKebabCase } from '@/utilities/toKebabCase'

import { sectionBackgroundClass } from './shared/background'
import React, { Fragment } from 'react'

import type { Category, Page } from '../payload-types'
import { blockOn } from '@/lib/features'
import { getAb } from '@/lib/ab.server'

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
  stories: StoriesBlock,
  shortVideos: ShortVideosBlock,
  quizTeaser: QuizTeaserBlock,
  bundleTeaser: BundleTeaserBlock,
  trustBar: TrustBarBlock,
  categoryTiles: CategoryTilesBlock,
  productList: ProductListBlock,
  forYou: ForYouBlock,
  saleProducts: SaleProductsBlock,
  brands: BrandsBlock,
  imageFeatures: ImageFeaturesBlock,
  categoryList: CategoryListBlock,
  postsList: PostsListBlock,
  faq: FaqBlock,
  pageHeader: PageHeaderBlock,
  stats: StatsBlock,
  timeline: TimelineBlock,
  promoGrid: PromoGridBlock,
  richTextBlock: RichTextSection,
  reviewsWall: ReviewsWallBlock,
  imageText: ImageTextBlock,
  beforeAfter: BeforeAfterBlock,
  contact: ContactBlock,
  categoryIndex: CategoryIndexBlock,
  offerHero: OfferHeroBlock,
  comparison: ComparisonBlock,
  invite: InviteBlock,
  leadForm: LeadFormBlock,
  selfCheck: SelfCheckBlock,
  savingsCalc: SavingsCalcBlock,
  formats: FormatsBlock,
  ladder: LadderBlock,
  mentor: MentorBlock,
  fitCheck: FitCheckBlock,
}

type AnyBlock = Page['layout'][0] | NonNullable<Category['layout']>[0]

// Spacing like the Loyalty theme (globals.css .sec): flush blocks sit edge to edge (hero slider, trust bar),
// bands have their own background and padding on both sides, the rest get the section gap below.
function sectionClass(block: AnyBlock): string {
  if (
    block.blockType === 'heroSlider' ||
    block.blockType === 'trustBar' ||
    block.blockType === 'pageHeader'
  )
    return 'sec sec--flush'
  // Stories right under the hero: a small gap of their own (the «overlap» look rides on the hero's edge)
  if (block.blockType === 'stories') return 'pt-5 pb-8 md:pt-6 md:pb-10'
  // Image + text on phones: the media sits edge to edge at the top of its section (no gap above); from sm it has
  // page margins and rounded corners, so the usual gap comes back. Not when a drawing stands for the photo: it is
  // hidden on phones, so the text comes first and keeps the gap.
  const phoneFlush =
    block.blockType === 'imageText' && !isInfoVisual(block.visual) && (block.image || block.video)
      ? ' max-sm:pt-0!'
      : ''
  const band = 'background' in block ? sectionBackgroundClass(block.background) : null
  if (band) return band + phoneFlush
  if (phoneFlush) return 'sec' + phoneFlush
  if (block.blockType === 'productList' && 'layout' in block && block.layout === 'banner')
    return 'sec sec--band bg-secondary'
  return 'sec'
}

const PAIR = ['quizTeaser', 'bundleTeaser']
export const isPair = (a?: AnyBlock, b?: AnyBlock) =>
  !!a &&
  !!b &&
  a.blockType !== b.blockType &&
  PAIR.includes(a.blockType) &&
  PAIR.includes(b.blockType)

/** The blocks that are drawn, in order: those of a feature that is off (lib/features) are left out, so a quiz
 *  teaser alone never pairs; so are B-only sections of an A/B test that isn't running. Pairs are formed after this
 *  (renderSection uses it too, to see the same neighbours). */
export async function shownBlocks(list: AnyBlock[] | undefined) {
  const { marks } = await getAb()
  return (list ?? []).filter(
    (b) => blockOn(b.blockType) && (b.id ? marks[b.id] : undefined) !== 'hide',
  )
}

export async function RenderBlocks(props: {
  blocks: AnyBlock[]
  /** The page's title: the page header block's h1 when its own heading is empty. */
  pageTitle?: string
  /** A page in draft mode (the page builder's preview): its draft's updatedAt — each section becomes swappable. */
  rev?: string
}) {
  const { pageTitle, rev } = props
  const { marks } = await getAb()
  const abOf = (b?: AnyBlock) => (b?.id ? marks[b.id] : undefined)
  const blocks = await shownBlocks(props.blocks)

  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    return (
      <Fragment>
        {blocks.map((block, index) => {
          const section = renderOne(block, index)
          return rev && block.id && section ? (
            <BuilderSlot id={block.id} key={block.id} rev={rev}>
              {section}
            </BuilderSlot>
          ) : (
            section
          )
        })}
      </Fragment>
    )
  }

  return null

  function renderOne(block: AnyBlock, index: number) {
    const { blockName, blockType } = block

    // Quiz + set builder side by side: the first of the two renders both, the second is skipped
    const next = blocks[index + 1]
    const prev = blocks[index - 1]
    if (isPair(prev, block)) return null
    if (isPair(block, next)) {
      const Quiz = sectionComponents.quizTeaser
      const Bundle = sectionComponents.bundleTeaser
      const [quiz, bundle] = block.blockType === 'quizTeaser' ? [block, next] : [next, block]
      return (
        <Reveal
          className="sec"
          data-ab={abOf(block) ?? abOf(next)}
          data-block={block.id ?? undefined}
          data-section="quizBundle"
          key={block.id ?? index}
        >
          <div className="container grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6 [&:has(>:only-child)]:grid-cols-1">
            {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
            {/* @ts-ignore - each component takes its own block type */}
            <Quiz {...quiz} paired />
            {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
            {/* @ts-ignore - each component takes its own block type */}
            <Bundle {...bundle} paired />
          </div>
        </Reveal>
      )
    }

    if (blockType && blockType in sectionComponents) {
      const Section = sectionComponents[blockType as keyof typeof sectionComponents]
      return (
        <Reveal
          className={sectionClass(block)}
          data-ab={abOf(block)}
          data-block={block.id ?? undefined}
          data-section={blockType}
          id={blockName ? toKebabCase(blockName) : undefined}
          key={block.id ?? index}
          off={blockType === 'stories'}
        >
          {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
          {/* @ts-ignore - each component takes its own block type */}
          <Section {...block} pageTitle={pageTitle} />
        </Reveal>
      )
    }

    if (blockType && blockType in blockComponents) {
      const Block = blockComponents[blockType as keyof typeof blockComponents]

      if (Block) {
        return (
          <div
            className="my-16"
            data-ab={abOf(block)}
            data-block={block.id ?? undefined}
            data-section={blockType}
            key={index}
          >
            {/* eslint-disable-next-line @typescript-eslint/ban-ts-comment */}
            {/* @ts-ignore - weird type mismatch here */}
            <Block id={toKebabCase(blockName!)} {...block} />
          </div>
        )
      }
    }
    return null
  }
}
