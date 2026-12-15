// Rich text features of the product description («Основне → Опис») beyond the root editor: headings h2–h4, the
// toolbars and a divider. Shared by the Products editor and the AI description writer (HTML → Lexical), so both
// know the same nodes.
import {
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  type LexicalEditorProps,
} from '@payloadcms/richtext-lexical'

type FeaturesFn = Extract<
  NonNullable<LexicalEditorProps['features']>,
  (...args: never[]) => unknown
>
type Features = ReturnType<FeaturesFn>

export const productContentFeatures = (rootFeatures: Features): Features => [
  ...rootFeatures,
  HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
  FixedToolbarFeature(),
  InlineToolbarFeature(),
  HorizontalRuleFeature(),
]
