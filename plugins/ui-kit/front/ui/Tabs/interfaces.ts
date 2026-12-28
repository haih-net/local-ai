import type { ReactNode } from 'react'

/** Одна вкладка с подписью и содержимым. */
export interface TabsItem {
  /** Стабильный идентификатор вкладки. */
  readonly id: string
  /** Подпись на кнопке вкладки. */
  readonly label: string
  /** Содержимое, которое показывается при выборе вкладки. */
  readonly content: ReactNode
}

/** Свойства компонента вкладок. */
export interface TabsProps {
  /** Доступное имя группы вкладок для экранных дикторов. */
  readonly label: string
  /** Список вкладок; пустой список ничего не отображает. */
  readonly items: readonly TabsItem[]
  /** Идентификатор выбранной вкладки в управляемом режиме. */
  readonly selectedId?: string
  /** Идентификатор выбранной вкладки по умолчанию в неуправляемом режиме. */
  readonly defaultSelectedId?: string
  /** Вызывается при выборе вкладки пользователем. */
  readonly onSelect?: (id: string) => void
}
