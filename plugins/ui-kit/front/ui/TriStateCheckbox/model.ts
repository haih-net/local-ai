/** Возвращает значение, которое флажок показывает: выбранное или значение по умолчанию. */
export function effectiveTriStateValue(
  value: boolean | undefined,
  defaultValue: boolean | undefined,
): boolean {
  return value ?? defaultValue ?? false
}

/**
 * Вычисляет следующее состояние флажка по кругу: значение по умолчанию, затем
 * противоположное выбранное, затем значение по умолчанию явно и снова «не выбрано».
 * Если значение по умолчанию неизвестно, круг идёт так: не выбрано, включено, выключено.
 */
export function nextTriStateValue(
  value: boolean | undefined,
  defaultValue: boolean | undefined,
): boolean | undefined {
  if (value === undefined) {
    return defaultValue === undefined ? true : !defaultValue
  }
  if (defaultValue === undefined) {
    return value ? false : undefined
  }
  return value === defaultValue ? undefined : defaultValue
}
