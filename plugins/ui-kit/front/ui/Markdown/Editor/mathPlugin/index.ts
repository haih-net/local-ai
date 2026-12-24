import {
  addExportVisitor$,
  addImportVisitor$,
  addLexicalNode$,
  addMdastExtension$,
  addSyntaxExtension$,
  addToMarkdownExtension$,
  realmPlugin,
  type LexicalExportVisitor,
  type MdastImportVisitor,
} from '@mdxeditor/editor'
import {
  mathFromMarkdown,
  mathToMarkdown,
  type InlineMath,
  type Math,
} from 'mdast-util-math'
import { math } from 'micromark-extension-math'

import {
  $createBlockMathNode,
  $isBlockMathNode,
  BlockMathNode,
} from './BlockMathNode'
import {
  $createInlineMathNode,
  $isInlineMathNode,
  InlineMathNode,
} from './InlineMathNode'

/** Переносит встроенные формулы из Markdown в дерево Lexical. */
const MdastInlineMathVisitor: MdastImportVisitor<InlineMath> = {
  testNode: (node) => node.type === 'inlineMath',

  visitNode({ mdastNode, actions }) {
    actions.addAndStepInto($createInlineMathNode(mdastNode.value))
  },
}

/** Переносит блочные формулы из Markdown в дерево Lexical. */
const MdastBlockMathVisitor: MdastImportVisitor<Math> = {
  testNode: (node) => node.type === 'math',

  visitNode({ mdastNode, actions }) {
    actions.addAndStepInto($createBlockMathNode(mdastNode.value))
  },
}

/** Возвращает встроенные формулы из дерева Lexical в Markdown. */
const LexicalInlineMathVisitor: LexicalExportVisitor<
  InlineMathNode,
  InlineMath
> = {
  testLexicalNode: $isInlineMathNode,
  visitLexicalNode({ actions, mdastParent, lexicalNode }) {
    actions.appendToParent(mdastParent, {
      type: 'inlineMath',
      value: lexicalNode.getValue(),
    })
  },
}

/** Возвращает блочные формулы из дерева Lexical в Markdown. */
const LexicalBlockMathVisitor: LexicalExportVisitor<BlockMathNode, Math> = {
  testLexicalNode: $isBlockMathNode,
  visitLexicalNode({ actions, mdastParent, lexicalNode }) {
    actions.appendToParent(mdastParent, {
      type: 'math',
      value: lexicalNode.getValue(),
    })
  },
}

/** Подключает разбор, отображение и экспорт формул KaTeX в редактор Markdown. */
export const mathPlugin = realmPlugin({
  init: (realm) => {
    realm.pubIn({
      [addSyntaxExtension$]: math(),
      [addMdastExtension$]: mathFromMarkdown(),
      [addToMarkdownExtension$]: mathToMarkdown(),
      [addImportVisitor$]: [MdastInlineMathVisitor, MdastBlockMathVisitor],
      [addExportVisitor$]: [LexicalInlineMathVisitor, LexicalBlockMathVisitor],
      [addLexicalNode$]: [InlineMathNode, BlockMathNode],
    })
  },
})
