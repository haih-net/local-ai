declare module 'virtual:local-ai/front-plugins' {
  import type { FrontPluginEntry } from '../core/contracts/front'

  /** Статические загрузчики, собранные из установленных манифестов. */
  export const frontPluginEntries: readonly FrontPluginEntry[]
}
