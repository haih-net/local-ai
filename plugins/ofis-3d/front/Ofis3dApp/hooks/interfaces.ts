import type { Ofis3dSceneAgent } from '../../interfaces'

/** Параметры загрузки агентов для сцены офиса. */
export interface UseOfis3dAgentsParams {
  /** Нужно ли грузить список из ядра; ложь — используются мок-агенты историй. */
  readonly enabled: boolean
  /** Базовый адрес аватаров по id агента. */
  readonly avatarsBaseUrl?: string
  /** Аватар-фолбэк, если файла агента ещё нет. */
  readonly fallbackAvatarUrl?: string
}

/** Результат загрузки агентов: список с адресами аватаров или текст ошибки. */
export interface UseOfis3dAgentsResult {
  /** Агенты в стабильном порядке; `undefined`, пока список ещё не загружен. */
  readonly agents?: readonly Ofis3dSceneAgent[]
  /** Текст ошибки загрузки, если ядро не ответило. */
  readonly error?: string
}
