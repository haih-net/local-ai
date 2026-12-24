import katex from 'katex'
import {
  $applyNodeReplacement,
  DecoratorNode,
  type DOMExportOutput,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from 'lexical'
import type React from 'react'

/** Тип узла встроенной формулы в дереве Lexical. */
export const TYPE_NAME = 'inline-math' as const

/** Сериализованное представление встроенной формулы. */
export type SerializedInlineMathNode = Spread<
  { type: typeof TYPE_NAME; value: string },
  SerializedLexicalNode
>

/** Хранит встроенную формулу KaTeX и выводит её внутри строки текста. */
export class InlineMathNode extends DecoratorNode<React.JSX.Element> {
  __value: string

  /** Возвращает имя типа узла для сериализации Lexical. */
  static getType(): string {
    return TYPE_NAME
  }

  /** Создаёт копию узла с тем же значением формулы. */
  static clone(node: InlineMathNode): InlineMathNode {
    return new InlineMathNode(node.__value, node.__key)
  }

  /** Создаёт узел с исходным текстом формулы. */
  constructor(value: string, key?: NodeKey) {
    super(key)
    this.__value = value
  }

  /** Возвращает исходный текст формулы. */
  getValue(): string {
    return this.__value
  }

  /** Записывает новый текст формулы в изменяемую копию узла. */
  setValue(value: string): void {
    this.getWritable().__value = value
  }

  /** Создаёт встроенный DOM-элемент формулы. */
  createDOM(): HTMLElement {
    return document.createElement('span')
  }

  /** Сообщает Lexical, что DOM-элемент узла не обновляется на месте. */
  updateDOM(): false {
    return false
  }

  /** Экспортирует формулу в Markdown при копировании и импорте. */
  exportDOM(): DOMExportOutput {
    return {
      element: new Text(`$${this.getValue()}$`),
    }
  }

  /** Отрисовывает формулу через KaTeX внутри строки. */
  decorate(): React.JSX.Element {
    const html = katex.renderToString(this.__value, { throwOnError: false })

    return (
      <span
        className="katex-inline"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }

  /** Восстанавливает узел из сохранённого JSON. */
  static importJSON(serializedNode: SerializedInlineMathNode): InlineMathNode {
    return $createInlineMathNode(serializedNode.value)
  }

  /** Представляет узел в виде JSON для сохранения состояния редактора. */
  exportJSON(): SerializedInlineMathNode {
    return {
      ...super.exportJSON(),
      type: TYPE_NAME,
      value: this.__value,
    }
  }

  /** Разрешает выделение узла с клавиатуры. */
  isKeyboardSelectable(): boolean {
    return true
  }

  /** Указывает, что формула встроена в строку текста. */
  isInline(): boolean {
    return true
  }
}

/** Создаёт узел встроенной формулы KaTeX. */
export function $createInlineMathNode(value: string): InlineMathNode {
  return $applyNodeReplacement(new InlineMathNode(value))
}

/** Проверяет, что узел Lexical является встроенной формулой. */
export function $isInlineMathNode(
  node: LexicalNode | null | undefined,
): node is InlineMathNode {
  return node instanceof InlineMathNode
}
