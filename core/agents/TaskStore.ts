import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import type { AgentTask, AgentTaskEvent } from './contracts'

/** Результат идемпотентной команды, сохранённый вместе с состоянием задач. */
export interface AgentCommandReceipt {
  readonly requestId: string
  readonly kind: 'create' | 'continue' | 'cancel' | 'respond'
  readonly fingerprint: string
  readonly taskId: string
}

/** Ожидающий ответ адаптера запрос, привязанный к конкретному ходу. */
export interface PendingAgentRequest {
  readonly requestId: string
  readonly taskId: string
  readonly turnId: string
  readonly kind: 'approval' | 'input'
}

/** Вся сохраняемая картина runtime: задачи, журнал и ключи идемпотентности. */
export interface AgentTaskState {
  readonly version: 1
  readonly lastSequence: number
  readonly tasks: readonly AgentTask[]
  readonly events: readonly AgentTaskEvent[]
  readonly commands: readonly AgentCommandReceipt[]
  readonly pendingRequests: readonly PendingAgentRequest[]
}

/** Хранилище снимка задач, отделённое от конкретной файловой системы. */
export interface AgentTaskStore {
  readonly load: () => Promise<AgentTaskState>
  readonly save: (state: AgentTaskState) => Promise<void>
}

/** Создаёт пустое состояние для нового ядра или подменного хранилища в тестах. */
export function createEmptyAgentTaskState(): AgentTaskState {
  return {
    version: 1,
    lastSequence: 0,
    tasks: [],
    events: [],
    commands: [],
    pendingRequests: [],
  }
}

/** Хранит задачи атомарным JSON-снимком, чтобы рестарт не оставлял половину файла. */
export class FileAgentTaskStore implements AgentTaskStore {
  /** Запоминает путь к снимку; каталог создаётся только при первой записи. */
  constructor(private readonly filePath: string) {}

  /** Читает снимок с диска либо возвращает пустое состояние при первом запуске. */
  async load(): Promise<AgentTaskState> {
    try {
      const content = await readFile(this.filePath, 'utf8')
      return parseState(content)
    } catch (error) {
      if (isMissingFileError(error)) {
        return createEmptyAgentTaskState()
      }

      throw error
    }
  }

  /** Записывает временный файл и атомарно переименовывает его поверх снимка. */
  async save(state: AgentTaskState): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true, mode: 0o700 })
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`
    await writeFile(temporaryPath, JSON.stringify(state), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await rename(temporaryPath, this.filePath)
  }
}

/** Хранит состояние только в памяти и используется тестами без файловой системы. */
export class MemoryAgentTaskStore implements AgentTaskStore {
  private state: AgentTaskState = createEmptyAgentTaskState()

  /** Возвращает последний сохранённый снимок без разделяемых изменяемых ссылок. */
  async load(): Promise<AgentTaskState> {
    return cloneState(this.state)
  }

  /** Заменяет снимок целиком, как это делает файловое хранилище. */
  async save(state: AgentTaskState): Promise<void> {
    this.state = cloneState(state)
  }
}

/** Проверяет минимальную форму снимка, не доверяя повреждённому JSON с диска. */
function parseState(content: string): AgentTaskState {
  const value: unknown = JSON.parse(content)

  if (!isRecord(value) || value.version !== 1) {
    throw new Error('Неподдерживаемая версия файла состояния агентов')
  }

  if (
    typeof value.lastSequence !== 'number' ||
    !Array.isArray(value.events) ||
    !Array.isArray(value.commands) ||
    !Array.isArray(value.pendingRequests)
  ) {
    throw new Error('Файл состояния агентов имеет неверную структуру')
  }

  const tasks = Array.isArray(value.tasks) ? value.tasks : []
  if (!tasks.every(isStoredTask)) {
    throw new Error('Файл состояния агентов содержит повреждённую задачу')
  }

  return {
    version: 1,
    lastSequence: value.lastSequence,
    tasks: tasks as readonly AgentTask[],
    events: value.events as readonly AgentTaskEvent[],
    commands: value.commands as readonly AgentCommandReceipt[],
    pendingRequests: value.pendingRequests as readonly PendingAgentRequest[],
  }
}

/** Проверяет обязательные поля задачи, нужные scheduler до запуска адаптеров. */
function isStoredTask(value: unknown): value is AgentTask {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.providerId === 'string' &&
    typeof value.adapterId === 'string' &&
    typeof value.status === 'string' &&
    Array.isArray(value.turns) &&
    Array.isArray(value.messages) &&
    isRecord(value.config)
  )
}

/** Отличает первый запуск от ошибки чтения существующего файла состояния. */
function isMissingFileError(error: unknown): boolean {
  return (
    isRecord(error) && typeof error.code === 'string' && error.code === 'ENOENT'
  )
}

/** Проверяет, что значение является индексируемым JSON-подобным объектом. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Копирует снимок, чтобы тестовое хранилище не делило изменяемые массивы. */
function cloneState(state: AgentTaskState): AgentTaskState {
  return structuredClone(state)
}
