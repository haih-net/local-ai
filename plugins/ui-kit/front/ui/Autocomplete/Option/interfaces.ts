import type { AutocompleteOption } from '../interfaces'

/** Свойства одного варианта выпадающего списка автокомплита. */
export interface AutocompleteOptionItemProps {
  readonly option: AutocompleteOption
  readonly index: number
  readonly id: string
  readonly active: boolean
  readonly selected: boolean
  readonly onSelect: (option: AutocompleteOption) => void
  readonly onActive: (index: number) => void
}
