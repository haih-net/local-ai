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
