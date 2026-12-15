// Rich text features of blog posts beyond the root editor (bold, italic, lists, links): headings h2–h4.
// Shared by the Posts editor and the Shopify import (HTML → Lexical), so both know the same nodes.
import { HeadingFeature } from '@payloadcms/richtext-lexical'
import type { LexicalEditorProps } from '@payloadcms/richtext-lexical'

// The editor's own feature list type (as lexicalEditor({ features }) hands it over)
type FeaturesFn = Extract<
  NonNullable<LexicalEditorProps['features']>,
  (...args: never[]) => unknown
>
type Features = ReturnType<FeaturesFn>

export const postContentFeatures = (rootFeatures: Features): Features => [
  ...rootFeatures,
  HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
]
