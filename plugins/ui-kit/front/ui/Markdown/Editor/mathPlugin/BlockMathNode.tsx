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

/** Тип узла блочной формулы в дереве Lexical. */
export const TYPE_NAME = 'block-math' as const

/** Сериализованное представление блочной формулы. */
export type SerializedBlockMathNode = Spread<
  { type: typeof TYPE_NAME; value: string },
  SerializedLexicalNode
>

/** Хранит блочную формулу KaTeX и выводит её отдельным элементом документа. */
export class BlockMathNode extends DecoratorNode<React.JSX.Element> {
  __value: string

  /** Возвращает имя типа узла для сериализации Lexical. */
  static getType(): string {
    return TYPE_NAME
  }

  /** Создаёт копию узла с тем же значением формулы. */
  static clone(node: BlockMathNode): BlockMathNode {
    return new BlockMathNode(node.__value, node.__key)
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

  /** Создаёт контейнерный DOM-элемент блочной формулы. */
  createDOM(): HTMLElement {
    return document.createElement('div')
  }

  /** Сообщает Lexical, что DOM-элемент узла не обновляется на месте. */
  updateDOM(): false {
    return false
  }

  /** Экспортирует формулу в Markdown при копировании и импорте. */
  exportDOM(): DOMExportOutput {
    return {
      element: new Text(`$$${this.getValue()}$$`),
    }
  }

  /** Отрисовывает формулу через KaTeX в блочном режиме. */
  decorate(): React.JSX.Element {
    const html = katex.renderToString(this.__value, {
      throwOnError: false,
      displayMode: true,
    })

    return (
      <div className="katex-block" dangerouslySetInnerHTML={{ __html: html }} />
    )
  }

  /** Восстанавливает узел из сохранённого JSON. */
  static importJSON(serializedNode: SerializedBlockMathNode): BlockMathNode {
    return $createBlockMathNode(serializedNode.value)
  }

  /** Представляет узел в виде JSON для сохранения состояния редактора. */
  exportJSON(): SerializedBlockMathNode {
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

  /** Указывает, что формула занимает отдельный блок. */
  isInline(): boolean {
    return false
  }
}

/** Создаёт узел блочной формулы KaTeX. */
export function $createBlockMathNode(value: string): BlockMathNode {
  return $applyNodeReplacement(new BlockMathNode(value))
}

/** Проверяет, что узел Lexical является блочной формулой. */
export function $isBlockMathNode(
  node: LexicalNode | null | undefined,
): node is BlockMathNode {
  return node instanceof BlockMathNode
}
