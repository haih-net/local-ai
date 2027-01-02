import { Box } from 'lucide-react'

import type { FrontPlugin } from '@local-ai/plugin-contracts/front'

import { Ofis3dApp } from './Ofis3dApp'

/** Регистрирует окно 3D-офиса на рабочем столе. */
const activateOfis3d = ({
  registerSystemApp,
}: Parameters<FrontPlugin['activate']>[0]): void => {
  registerSystemApp({
    id: 'ofis-3d',
    title: '3D-офис',
    description: 'Изометрическая комната офиса с аватаром агента',
    icon: Box,
    component: Ofis3dApp,
    order: 20,
  })
}

/** Плагин окна 3D-офиса: изометрическая сцена на three и React Three Fiber. */
export const ofis3dPlugin: FrontPlugin = {
  id: 'ofis-3d',
  activate: activateOfis3d,
}

export { Ofis3dApp } from './Ofis3dApp'

export default ofis3dPlugin
