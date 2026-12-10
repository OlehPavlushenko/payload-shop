// Code block (rich text inside posts): the code and its language, rendered by ./Component.client.
import React from 'react'

import { Code } from '../lazy'

export type CodeBlockProps = {
  code: string
  language?: string
  blockType: 'code'
}

export const CodeBlock: React.FC<
  CodeBlockProps & {
    id?: string | number
    className?: string
  }
> = ({ className, code, language }) => {
  return (
    <div className={[className, 'not-prose'].filter(Boolean).join(' ')}>
      <Code code={code} language={language} />
    </div>
  )
}
