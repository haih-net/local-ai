/** Режим правой панели приложения конфигураций. */
export type ConfigsAppMode = 'view' | 'create' | 'edit'

/** Свойства элемента списка конфигураций. */
export interface ConfigsAppListItemProps {
  readonly id: string
  readonly name: string
  readonly summary: string
  readonly active: boolean
  readonly onSelect: (id: string) => void
}
