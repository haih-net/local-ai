/** Ключ отказа от автоподсказки создания агента. */
export const ONBOARDING_DISMISSED_STORAGE_KEY =
  'local-ai-main-agent-onboarding-dismissed'

/** Читает, отклонял ли пользователь автоподсказку создания агента. */
export const isOnboardingDismissed = (): boolean => {
  try {
    return (
      window.localStorage.getItem(ONBOARDING_DISMISSED_STORAGE_KEY) === 'true'
    )
  } catch {
    return false
  }
}

/** Запоминает отказ от автоподсказки создания агента. */
export const storeOnboardingDismissed = (): void => {
  try {
    window.localStorage.setItem(ONBOARDING_DISMISSED_STORAGE_KEY, 'true')
  } catch {
    // Хранилище недоступно: подсказка появится при следующем открытии окна.
  }
}
