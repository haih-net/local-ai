/** Форматирует сырое тело запроса как JSON с отступом в два пробела. */
export function formatInferenceRequestBody(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body)

    if (parsed === undefined) {
      return body
    }

    return JSON.stringify(parsed, null, 2)
  } catch {
    return body
  }
}

/** Форматирует дату и время запроса для списка и заголовка. */
export function formatInferenceRequestTime(createdAt: string): string {
  const date = new Date(createdAt)

  if (Number.isNaN(date.getTime())) {
    return createdAt
  }

  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
