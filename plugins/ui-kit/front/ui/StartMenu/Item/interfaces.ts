import type { TreeState } from 'react-stately'

import type { StartMenuItemModel, StartMenuEntry } from '../interfaces'

/** Свойства одного пункта меню «Пуск». */
export interface StartMenuItemProps {
  item: StartMenuItemModel
  state: TreeState<StartMenuEntry>
}
