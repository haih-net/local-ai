import './prism'

import {
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  headingsPlugin,
  imagePlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  MDXEditor,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  type MDXEditorProps,
  type RealmPlugin,
} from '@mdxeditor/editor'
import editorStyles from '@mdxeditor/editor/style.css?url'
import katexStyles from 'katex/dist/katex.min.css?url'
import type React from 'react'
import { memo, useCallback, useMemo } from 'react'

import { MarkdownStyled } from '../index.styles'
import { MarkdownEditorStyled } from './index.styles'
import type { MarkdownEditorProps } from './interfaces'
import { mathPlugin } from './mathPlugin'
import { MarkdownEditorToolbar } from './Toolbar'
import { translateMarkdownEditor } from './translations'

/** Языки блоков кода, доступные в панели редактора. */
const CODE_BLOCK_LANGUAGES: Record<string, string> = {
  '': 'Plain Text',
  text: 'Plain Text',
  js: 'JavaScript',
  ts: 'TypeScript',
  tsx: 'TypeScript (React)',
  jsx: 'JavaScript (React)',
  css: 'CSS',
  html: 'HTML',
  json: 'JSON',
  bash: 'Bash',
  shell: 'Shell',
  sql: 'SQL',
  gql: 'GraphQL',
  python: 'Python',
  markdown: 'Markdown',
  django: 'Jinja/Django',
  env: 'Environment',
  yaml: 'YAML',
}

/** Создаёт набор плагинов редактора Markdown. */
const createPlugins = (): RealmPlugin[] => [
  headingsPlugin(),
  listsPlugin(),
  thematicBreakPlugin(),
  quotePlugin(),
  imagePlugin(),
  linkPlugin(),
  linkDialogPlugin(),
  codeBlockPlugin({ defaultCodeBlockLanguage: 'text' }),
  codeMirrorPlugin({ codeBlockLanguages: CODE_BLOCK_LANGUAGES }),
  tablePlugin(),
  markdownShortcutPlugin(),
  mathPlugin(),
  diffSourcePlugin({ viewMode: 'rich-text' }),
  toolbarPlugin({
    toolbarContents: () => <MarkdownEditorToolbar />,
  }),
]

/** Редактор Markdown на MDXEditor: панель действий, формулы KaTeX и типографика документа. */
const MarkdownEditorComponent: React.FC<MarkdownEditorProps> = ({
  value,
  onChange,
}) => {
  const plugins = useMemo(createPlugins, [])

  /** Сообщает об ошибке разбора Markdown без остановки редактирования. */
  const handleError = useCallback<NonNullable<MDXEditorProps['onError']>>(
    ({ error, source }) => {
      console.error('Ошибка разбора Markdown:', error, source)
    },
    [],
  )

  return (
    <MarkdownEditorStyled>
      <link rel="stylesheet" href={editorStyles} precedence="default" />
      <link rel="stylesheet" href={katexStyles} precedence="default" />
      <MarkdownStyled>
        <MDXEditor
          className="local-ai-markdown-editor"
          contentEditableClassName="content"
          markdown={value ?? ''}
          onChange={onChange}
          onError={handleError}
          plugins={plugins}
          translation={translateMarkdownEditor}
        />
      </MarkdownStyled>
    </MarkdownEditorStyled>
  )
}

/** Редактор Markdown, устойчивый к перерисовке родителя без пересоздания редактора. */
export const MarkdownEditor = memo(MarkdownEditorComponent)
