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

import { getResizedImagePath } from '../../helpers/getResizedImagePath'
import type { ImageSize } from '../../helpers/interfaces'
import { MarkdownStyled } from './index.styles'
import type { MarkdownProps } from './interfaces'

const IMAGE_SIZES: readonly ImageSize[] = [
  'thumb',
  'small',
  'middle',
  'big',
  'origin',
]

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

/** Читает размер копии картинки из параметра `size`, иначе берёт средний. */
const resolveImageSize = (size: string | null): ImageSize =>
  IMAGE_SIZES.find((value) => value === size) ?? 'middle'

/**
 * Отдаёт сохранённые картинки уменьшенными копиями, а внешние адреса — как есть.
 * Размер копии задаётся параметром `?size=` в адресе картинки.
 */
const renderImage = ({
  node: _node,
  src,
  alt,
  title,
  ...props
}: ComponentProps<'img'> & ExtraProps) => {
  if (src === undefined) {
    return null
  }

  const [path, query] = src.split('?')
  const size = resolveImageSize(new URLSearchParams(query).get('size'))

  return (
    <img
      {...props}
      src={getResizedImagePath(path ?? src, size)}
      alt={alt ?? ''}
      title={title}
      loading="lazy"
    />
  )
}

/** Заменяет теги Markdown элементами интерфейса. */
const markdownComponents: Components = {
  a: renderLink,
  img: renderImage,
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
