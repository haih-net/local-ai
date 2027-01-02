/** Запись манифеста спрайт-листа аватара (`storage/images/generated/avatars/sheets/index.json`). */
export interface AvatarSheetEntry {
  /** Идентификатор записи: `<имя>-<клип>`. */
  readonly id: string
  /** Имя аватара (пресет роли). */
  readonly name: string
  /** id агента, если лист сделан под конкретного агента. */
  readonly agentId: string | null
  /** Клип: `walk`, `idle`, `sit`, `gesture`. */
  readonly clip: string
  /** Число кадров в полосе. */
  readonly frames: number
  /** Темп проигрывания, кадров в секунду. */
  readonly fps: number
  /** Ширина кадра в пикселях. */
  readonly frameWidth: number
  /** Высота кадра в пикселях. */
  readonly frameHeight: number
  /** Адрес полосы: `/images/generated/avatars/sheets/<имя>-<клип>-sheet.png`. */
  readonly sheet: string
  /** Модель генерации. */
  readonly model: string
  /** Цена генерации в рублях. */
  readonly costRub: number | null
  /** Исходный спрайт-референс. */
  readonly source: string | null
  /** Время создания записи. */
  readonly createdAt: string
}

/** Настройки технического раздела ядра. */
export interface TechRouterOptions {
  /** Корень проекта, относительно которого ищется `storage`. */
  readonly rootDirectory: string
}
