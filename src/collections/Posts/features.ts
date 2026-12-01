// Rich text features of blog posts beyond the root editor (bold, italic, lists, links): headings h2–h4.
// Shared by the Posts editor and the Shopify import (HTML → Lexical), so both know the same nodes.
import { HeadingFeature } from '@payloadcms/richtext-lexical'
import type { FeatureProviderServer } from '@payloadcms/richtext-lexical'

export const postContentFeatures = (
  rootFeatures: FeatureProviderServer<any, any, any>[],
): FeatureProviderServer<any, any, any>[] => [
  ...rootFeatures,
  HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
]
