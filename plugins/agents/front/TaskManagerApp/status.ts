import type { ActivityStatus } from '../activity/interfaces'

/** Человекочитаемые названия статусов запросов, ходов и элементов. */
export const ACTIVITY_STATUS_LABELS: Readonly<Record<ActivityStatus, string>> =
  {
    queued: 'В очереди',
    running: 'Выполняется',
    waiting: 'Ожидает ответа',
    succeeded: 'Завершено',
    failed: 'Ошибка',
    cancelled: 'Отменено',
    interrupted: 'Прервано',
    unknown: 'Нет данных',
  }

/** Визуальный тон статуса для бейджей таск-менеджера. */
export type ActivityStatusTone = 'accent' | 'danger' | 'neutral'

/** Подбирает визуальный тон бейджа по статусу запроса. */
export const activityStatusTone = (
  status: ActivityStatus,
): ActivityStatusTone => {
  if (status === 'running' || status === 'waiting' || status === 'queued') {
    return 'accent'
  }

  if (status === 'failed' || status === 'interrupted') {
    return 'danger'
  }

  return 'neutral'
}

const ACTIVITY_ERROR_LABELS: Readonly<Record<string, string>> = {
  adapter_error: 'Ошибка адаптера',
  cancelled: 'Отменено пользователем',
  idempotency_conflict: 'Конфликт повтора команды',
  input_too_large: 'Слишком большой ввод',
  interrupted: 'Выполнение прервано',
  invalid_state: 'Недопустимое состояние',
  limit_exceeded: 'Превышен лимит',
  not_found: 'Не найдено',
  process_failure: 'Сбой процесса',
  protocol_error: 'Ошибка протокола',
  provider_unavailable: 'Провайдер недоступен',
  timeout: 'Таймаут',
  unsupported_action: 'Действие не поддерживается',
  validation: 'Ошибка проверки',
}

/** Подбирает понятное название ошибки runtime по её коду. */
export const activityErrorLabel = (
  code: string | undefined,
): string | undefined =>
  code === undefined ? undefined : (ACTIVITY_ERROR_LABELS[code] ?? code)

/** Определяет, что ошибка элемента выполнения относится к инструменту. */
export const isToolFailure = (
  itemKind: 'message' | 'tool' | 'interaction',
  isError: boolean | undefined,
  status: ActivityStatus,
): boolean => itemKind === 'tool' && (isError === true || status === 'failed')
