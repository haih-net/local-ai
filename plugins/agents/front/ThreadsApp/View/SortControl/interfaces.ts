import type {
  AgentDialogSortDirection,
  AgentDialogSortField,
} from '../../../api/contracts'

/** Свойства выбора сортировки списка тредов. */
export interface ThreadsAppSortControlProps {
  /** Выбранное поле сортировки. */
  readonly field: AgentDialogSortField
  /** Выбранное направление сортировки. */
  readonly direction: AgentDialogSortDirection
  /** Меняет поле сортировки. */
  readonly onChangeField: (field: AgentDialogSortField) => void
  /** Меняет направление сортировки. */
  readonly onChangeDirection: (direction: AgentDialogSortDirection) => void
}
