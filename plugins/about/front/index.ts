import { Info } from 'lucide-react'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'
import { AboutApp } from './AboutApp'

/** Регистрирует информационное приложение Local AI. */
const activateAbout = ({
  registerSystemApp,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerSystemApp({
    id: 'about',
    title: 'О системе',
    description: 'Сведения о Local AI',
    icon: Info,
    component: AboutApp,
    order: Number.MAX_SAFE_INTEGER,
  })
}

/** Плагин с независимым информационным приложением. */
export const aboutPlugin: FrontPlugin = {
  id: 'about',
  activate: activateAbout,
}

export { AboutApp } from './AboutApp'

export default aboutPlugin
