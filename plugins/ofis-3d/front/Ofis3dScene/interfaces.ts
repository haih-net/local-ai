import type { Ofis3dSceneAgent } from '../interfaces'
import type { Ofis3dOfficeLayout } from '../layout/interfaces'

/** Параметры изометрической сцены офиса со всеми агентами компании. */
export interface Ofis3dSceneProps {
  /** Агенты на сцене в стабильном порядке: у каждого своё место и аватар. */
  readonly agents: readonly Ofis3dSceneAgent[]
  /** Id выбранного агента; `null` — никто не выбран. */
  readonly selectedAgentId?: string | null
  /** Вызывается с id агента, по аватару которого кликнули. */
  readonly onSelectAgent?: (agentId: string) => void
  /** Вызывается с id агента, по которому сделали двойной клик. */
  readonly onOpenAgent?: (agentId: string) => void
  /** Готовая раскладка офиса; по умолчанию строится по списку агентов. */
  readonly office?: Ofis3dOfficeLayout
}
