import type React from 'react'
import type { ComponentProps } from 'react'
import ReactMarkdown, {
  defaultUrlTransform,
  type Components,
  type ExtraProps,
  type UrlTransform,
} from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import rehypePrism from 'rehype-prism-plus/common'
import rehypeRaw from 'rehype-raw'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import katexStyles from 'katex/dist/katex.min.css?url'

import { MarkdownStyled } from './index.styles'
import type { MarkdownProps } from './interfaces'

/** Пропускает телефонные и почтовые ссылки, которые отсекает стандартный фильтр. */
const urlTransform: UrlTransform = (url) => {
  if (url.startsWith('tel:') || url.startsWith('mailto:')) {
    return url
  }

  return defaultUrlTransform(url)
}

/** Открывает внешние ссылки в новой вкладке, а внутренние оставляет в текущем окне. */
const renderLink = ({
  node: _node,
  href,
  children,
  ...props
}: ComponentProps<'a'> & ExtraProps) => {
  if (href === undefined) {
    return <span {...props}>{children}</span>
  }

  const isExternal = /^https?:/i.test(href)

  return (
    <a
      {...props}
      href={href}
      rel={isExternal ? 'noreferrer' : props.rel}
      target={isExternal ? '_blank' : props.target}
    >
      {children}
    </a>
  )
}

/** Заменяет теги Markdown элементами интерфейса. */
const markdownComponents: Components = {
  a: renderLink,
}

/** Отображает текст как документ Markdown: разметку, таблицы, код и формулы. */
export const Markdown: React.FC<MarkdownProps> = ({ children }) => {
  if (children === null || children === undefined || children.length === 0) {
    return null
  }

  return (
    <MarkdownStyled>
      <link rel="stylesheet" href={katexStyles} precedence="default" />
      <ReactMarkdown
        components={markdownComponents}
        rehypePlugins={[
          rehypeRaw,
          rehypeKatex,
          [rehypePrism, { ignoreMissing: true }],
        ]}
        remarkPlugins={[remarkGfm, remarkMath]}
        urlTransform={urlTransform}
      >
        {children}
      </ReactMarkdown>
    </MarkdownStyled>
  )
}
