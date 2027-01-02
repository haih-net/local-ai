import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'

import type { Ofis3dSceneAgent } from '../interfaces'

/** Пропсы окна 3D-офиса: мок-агенты для историй и настройки адресов аватаров. */
export interface Ofis3dAppProps extends SystemAppComponentProps {
  /** Готовый список агентов для историй и тестов; в приложении приходит из ядра. */
  readonly agents?: readonly Ofis3dSceneAgent[]
  /** Базовый адрес аватаров по id агента; по умолчанию `/images/generated/avatars`. */
  readonly avatarsBaseUrl?: string
  /** Аватар-фолбэк, если файла агента ещё нет. */
  readonly fallbackAvatarUrl?: string
  /** Открывает диалог с агентом; по умолчанию — окно «ИИ-Агент» с его id. */
  readonly onOpenAgent?: (agentId: string) => void
}
