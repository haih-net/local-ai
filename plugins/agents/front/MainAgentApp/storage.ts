/** Ключ отказа от автоподсказки создания агента. */
export const ONBOARDING_DISMISSED_STORAGE_KEY =
  'local-ai-main-agent-onboarding-dismissed'

/** Сохранённый активный вызов прямого сообщения для восстановления окна. */
export interface StoredActiveInvocation {
  readonly turnId: string
  readonly agentId: string
  readonly conversationId: string
  readonly prompt: string
  readonly sessionId?: string
}

/** Возвращает ключ сессии конкретного агента. */
function sessionStorageKey(agentId: string): string {
  return `local-ai-agent:${agentId}:session-id`
}

/** Возвращает ключ активного вызова конкретного агента. */
function activeInvocationStorageKey(agentId: string): string {
  return `local-ai-agent:${agentId}:active-invocation`
}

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

/** Читает сохранённый идентификатор сессии агента после перезагрузки. */
export const getStoredSessionId = (agentId: string): string | undefined => {
  try {
    const sessionId = window.localStorage
      .getItem(sessionStorageKey(agentId))
      ?.trim()

    return sessionId === undefined || sessionId.length === 0
      ? undefined
      : sessionId
  } catch {
    return undefined
  }
}

/** Сохраняет идентификатор сессии агента, чтобы он пережил обновление страницы. */
export const storeSessionId = (agentId: string, sessionId: string): void => {
  try {
    window.localStorage.setItem(sessionStorageKey(agentId), sessionId)
  } catch {
    // Хранилище недоступно: сессия продолжится только в пределах текущей страницы.
  }
}

/** Забывает сохранённый активный тред агента, чтобы начать новый диалог. */
export const clearStoredSessionId = (agentId: string): void => {
  try {
    window.localStorage.removeItem(sessionStorageKey(agentId))
  } catch {
    // Хранилище недоступно: новый тред начнётся только в пределах страницы.
  }
}

/** Проверяет строковое поле сохранённого активного вызова. */
const readRequiredString = (
  record: Record<string, unknown>,
  name: string,
): string | undefined => {
  const value = record[name]
  return typeof value === 'string' && value.trim().length > 0
    ? value
    : undefined
}

/** Читает активный вызов агента, чтобы после перезагрузки подключиться к потоку. */
export const getStoredActiveInvocation = (
  agentId: string,
): StoredActiveInvocation | undefined => {
  try {
    const source = window.localStorage.getItem(
      activeInvocationStorageKey(agentId),
    )

    if (source === null) {
      return undefined
    }
    const parsed: unknown = JSON.parse(source)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return undefined
    }
    const record = parsed as Record<string, unknown>
    const turnId = readRequiredString(record, 'turnId')
    const storedAgentId = readRequiredString(record, 'agentId')
    const conversationId = readRequiredString(record, 'conversationId')
    const prompt = readRequiredString(record, 'prompt')
    if (
      turnId === undefined ||
      storedAgentId === undefined ||
      storedAgentId !== agentId ||
      conversationId === undefined ||
      prompt === undefined
    ) {
      return undefined
    }
    const sessionId = readRequiredString(record, 'sessionId')
    return {
      turnId,
      agentId: storedAgentId,
      conversationId,
      prompt,
      ...(sessionId === undefined ? {} : { sessionId }),
    }
  } catch {
    return undefined
  }
}

/** Сохраняет активный вызов агента, пока сервер не сообщит о завершении. */
export const storeActiveInvocation = (
  agentId: string,
  invocation: StoredActiveInvocation,
): void => {
  try {
    window.localStorage.setItem(
      activeInvocationStorageKey(agentId),
      JSON.stringify(invocation),
    )
  } catch {
    // Хранилище недоступно: после перезагрузки окно не восстановит этот вызов.
  }
}

/** Удаляет сохранённый активный вызов агента после завершения или отмены. */
export const clearStoredActiveInvocation = (agentId: string): void => {
  try {
    window.localStorage.removeItem(activeInvocationStorageKey(agentId))
  } catch {
    // Хранилище недоступно: очищать нечего.
  }
}
