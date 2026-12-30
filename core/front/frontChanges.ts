import { FRONT_CHANGED_EVENT } from '../contracts/front'

/**
 * Подписывается на сообщения Vite о правке исходников интерфейса.
 * В production и в тестах канал недоступен — возвращается пустая отписка.
 */
export const subscribeFrontChanges = (listener: () => void): (() => void) => {
  const hot = import.meta.hot

  if (hot === undefined) {
    return () => undefined
  }

  hot.on(FRONT_CHANGED_EVENT, listener)

  return () => hot.off(FRONT_CHANGED_EVENT, listener)
}
