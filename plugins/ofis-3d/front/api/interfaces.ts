import type { Ofis3dAgent } from '../interfaces'

/** Поля агента из GraphQL: тот же набор, что запрашивает окно «Агенты». */
export interface Ofis3dAgentRecord {
  readonly id: string
  readonly name: string
  readonly configId: string
  readonly configName: string
  readonly settings: unknown
  readonly createdAt: string
  readonly updatedAt: string
}

/** Ответ GraphQL-запроса со списком агентов компании. */
export interface Ofis3dAgentsQueryData {
  readonly agents: readonly Ofis3dAgentRecord[]
}

/** Параметры выбора адреса аватара агента. */
export interface Ofis3dAvatarUrlOptions {
  /** Базовый адрес папки с аватарами по id агента. */
  readonly baseUrl?: string
  /** Аватар-фолбэк, если файла агента ещё нет. */
  readonly fallbackUrl?: string
}

/** Список агентов с уже известными адресами аватаров. */
export interface Ofis3dResolvedAgent extends Ofis3dAgent {
  readonly avatarUrl: string
}

/** Запись манифеста спрайт-листов (`storage/images/generated/avatars/sheets/index.json`). */
export interface Ofis3dAvatarSheetEntry {
  readonly id: string
  readonly name: string
  readonly agentId: string | null
  readonly clip: string
  readonly frames: number
  readonly fps: number
  readonly frameWidth: number
  readonly frameHeight: number
  readonly sheet: string
  readonly model: string
  readonly costRub: number | null
  readonly source: string | null
  readonly createdAt: string
}

/** Найденный спрайт-лист аватара: адрес полосы, число кадров и темп. */
export interface Ofis3dAvatarSheet {
  readonly url: string
  readonly frames: number
  readonly fps: number
}

/** Параметры поиска спрайт-листа агента. */
export interface Ofis3dAvatarSheetOptions {
  /** Базовый адрес папки со спрайт-листами по id агента. */
  readonly baseUrl?: string
}
