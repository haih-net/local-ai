/** Тон текста: основной или приглушённый для второстепенных подписей. */
export type ExpandableTextTone = 'default' | 'muted'

/** Свойства текста, который раскрывается по нажатию кнопки. */
export interface ExpandableTextProps {
  /** Полный текст, который показывается целиком после раскрытия. */
  readonly text: string
  /** Сколько символов показывать до раскрытия; по умолчанию 360. */
  readonly limit?: number
  /** Тон текста: приглушённый используется для превью и подписей. */
  readonly tone?: ExpandableTextTone
  /** Открывает сущность по нажатию на сам текст, например диалог. */
  readonly onOpen?: () => void
}
