/** Форматирует время события для карточки таск-менеджера. */
export const formatActivityTime = (iso: string): string => {
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/** Сокращает длинный идентификатор только для компактного отображения. */
export const shortActivityId = (value: string): string =>
  value.length > 20 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value
