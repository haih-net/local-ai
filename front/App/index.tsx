import type React from 'react'

import { frontPluginEntries } from 'virtual:local-ai/front-plugins'

import { FrontPluginHost } from '../../core/front/FrontPluginHost'

/** Запускает стабильное ядро, которое подключает интерфейс только через плагины. */
export const App: React.FC = () => (
  <FrontPluginHost entries={frontPluginEntries} />
)
