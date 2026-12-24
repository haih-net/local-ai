import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { SystemShell } from './SystemShell'

/** Подключает рабочую поверхность как единственную системную оболочку. */
const activateShell = ({
  registerSystemShell,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerSystemShell(SystemShell)
}

/** Плагин интерфейсной оболочки, потребляющий приложения через контракт ядра. */
export const shellPlugin: FrontPlugin = {
  id: 'shell',
  activate: activateShell,
}

export { SystemShell } from './SystemShell'

export default shellPlugin
