/** Вариант выбора в автокомплите. */
export interface AutocompleteOption {
  readonly value: string
  readonly label: string
  readonly description?: string
}

/** Свойства доступного поля с поиском по вариантам. */
export interface AutocompleteProps {
  readonly options: readonly AutocompleteOption[]
  readonly value?: string
  readonly onChange: (value: string | undefined) => void
  readonly label?: string
  readonly placeholder?: string
  readonly emptyText?: string
  readonly loadingText?: string
  readonly isLoading?: boolean
  readonly disabled?: boolean
  readonly id?: string
  readonly describedBy?: string
}
