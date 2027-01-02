import type { Ofis3dSceneAgent } from '../../interfaces'
import type { Ofis3dOfficeLayout } from '../../layout/interfaces'

/** Содержимое сцены внутри канваса: свет, камера, офис, агенты и маркер цели. */
export interface Ofis3dSceneContentProps {
  /** Агенты на сцене в стабильном порядке: у каждого своё место и аватар. */
  readonly agents: readonly Ofis3dSceneAgent[]
  /** Раскладка офиса: комната под число агентов и их рабочие места. */
  readonly office: Ofis3dOfficeLayout
  /** Стартовый зум ортокамеры под размер комнаты. */
  readonly zoom: number
  /** Id выбранного агента; `null` — никто не выбран. */
  readonly selectedAgentId?: string | null
  /** Вызывается с id агента, по аватару которого кликнули. */
  readonly onSelectAgent?: (agentId: string) => void
  /** Вызывается с id агента, по которому сделали двойной клик. */
  readonly onOpenAgent?: (agentId: string) => void
}
