import type { ReactNode } from 'react'

/** Свойства флажка с тремя состояниями: по умолчанию, включено и выключено. */
export interface TriStateCheckboxProps {
  /** Видимая подпись флажка. */
  readonly children: ReactNode
  /** Явно выбранное значение; undefined — выбор не сделан и действует значение по умолчанию. */
  readonly value: boolean | undefined
  /** Значение по умолчанию, которое приглушённо показывается, пока выбор не сделан. */
  readonly defaultValue?: boolean
  /** Вызывается с новым состоянием; undefined возвращает выбор к значению по умолчанию. */
  readonly onChange: (value: boolean | undefined) => void
  readonly isDisabled?: boolean
  /** Идентификатор поля ввода для внешней подписи. */
  readonly id?: string
  /** Идентификатор элемента с пояснением к флажку. */
  readonly describedBy?: string
}
