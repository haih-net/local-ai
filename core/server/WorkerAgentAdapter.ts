import { randomUUID } from 'node:crypto'

import type {
  AgentAdapter,
  AgentAdapterEvent,
  AgentCapabilities,
  AgentError,
  AgentExecutionContext,
  AgentRequestResponse,
  AgentTurnHandle,
  AgentTurnInput,
  AgentTurnResult,
} from '../agents/contracts'

/** Метаданные адаптера, которые worker безопасно публикует в основной процесс. */
export interface WorkerAgentAdapterDescriptor {
  readonly id: string
  readonly capabilities: AgentCapabilities
}

/** Команды основного процесса, передаваемые адаптеру внутри worker. */
export type WorkerAgentInput =
  | {
      readonly type: 'agentStart'
      readonly adapterId: string
      readonly executionId: string
      readonly callId: number
      readonly input: AgentTurnInput
    }
  | {
      readonly type: 'agentCancel'
      readonly adapterId: string
      readonly executionId: string
      readonly callId: number
    }
  | {
      readonly type: 'agentRespond'
      readonly adapterId: string
      readonly executionId: string
      readonly callId: number
      readonly requestId: string
      readonly response: AgentRequestResponse
    }

/** Ответы и события worker, относящиеся к одному агентскому адаптеру. */
export type WorkerAgentOutput =
  | {
      readonly type: 'agentStarted'
      readonly adapterId: string
      readonly executionId: string
      readonly callId: number
    }
  | {
      readonly type: 'agentStartError'
      readonly adapterId: string
      readonly executionId: string
      readonly callId: number
      readonly error: string
    }
  | {
      readonly type: 'agentEvent'
      readonly adapterId: string
      readonly executionId: string
      readonly event: AgentAdapterEvent
    }
  | {
      readonly type: 'agentCompletion'
      readonly adapterId: string
      readonly executionId: string
      readonly result: AgentTurnResult
    }
  | {
      readonly type: 'agentControlResult'
      readonly adapterId: string
      readonly callId: number
      readonly error?: string
    }

interface ExecutionState {
  readonly context: AgentExecutionContext
  readonly resolveStart: () => void
  readonly rejectStart: (error: Error) => void
  readonly resolveCompletion: (result: AgentTurnResult) => void
  readonly startTimer: NodeJS.Timeout
}

interface PendingControl {
  readonly resolve: () => void
  readonly reject: (error: Error) => void
}

/** Представляет адаптер worker остальному ядру и аварийно завершает его активные ходы. */
export class WorkerAgentAdapter implements AgentAdapter {
  readonly id: string
  readonly capabilities: AgentCapabilities
  private readonly executions = new Map<string, ExecutionState>()
  private readonly controls = new Map<number, PendingControl>()
  private nextCallId = 1

  /** Сохраняет метаданные и канал отправки, не запуская код плагина в основном процессе. */
  constructor(
    descriptor: WorkerAgentAdapterDescriptor,
    private readonly postMessage: (message: WorkerAgentInput) => void,
    private readonly operationTimeoutMs: number,
  ) {
    this.id = descriptor.id
    this.capabilities = descriptor.capabilities
  }

  /** Запускает ход в worker и возвращает прокси управления его потоком и отменой. */
  execute(
    input: AgentTurnInput,
    context: AgentExecutionContext,
  ): Promise<AgentTurnHandle> {
    const executionId = randomUUID()
    let resolveStart: () => void = () => undefined
    let rejectStart: (error: Error) => void = () => undefined
    let resolveCompletion: (result: AgentTurnResult) => void = () => undefined
    const started = new Promise<void>((resolve, reject) => {
      resolveStart = resolve
      rejectStart = reject
    })

    const completion = new Promise<AgentTurnResult>((resolve) => {
      resolveCompletion = resolve
    })

    const startTimer = setTimeout(() => {
      const error = new Error('Адаптер плагина не начал ход вовремя')
      rejectStart(error)
      this.failExecution(executionId, error.message)
    }, this.operationTimeoutMs)

    startTimer.unref()
    this.executions.set(executionId, {
      context,
      resolveStart,
      rejectStart,
      resolveCompletion,
      startTimer,
    })
    const startCallId = this.takeCallId()
    this.postMessage({
      type: 'agentStart',
      adapterId: this.id,
      executionId,
      callId: startCallId,
      input,
    })

    return started.then(() => ({
      completion,
      cancel: () => this.control(executionId),
      respond: (requestId, response) =>
        this.respond(executionId, requestId, response),
    }))
  }

  /** Обрабатывает событие worker, относящееся к конкретному выполнению. */
  handleMessage(message: WorkerAgentOutput): void {
    if (message.adapterId !== this.id) {
      return
    }
    if (message.type === 'agentControlResult') {
      const control = this.controls.get(message.callId)
      this.controls.delete(message.callId)
      if (control !== undefined) {
        if (message.error === undefined) {
          control.resolve()
        } else {
          control.reject(new Error(message.error))
        }
      }
      return
    }

    const execution = this.executions.get(message.executionId)
    if (execution === undefined) {
      return
    }

    if (message.type === 'agentStarted') {
      clearTimeout(execution.startTimer)
      execution.resolveStart()
      return
    }
    if (message.type === 'agentStartError') {
      clearTimeout(execution.startTimer)
      this.executions.delete(message.executionId)
      execution.rejectStart(new Error(message.error))
      execution.resolveCompletion({
        status: 'failed',
        error: adapterError(message.error),
      })
      return
    }
    if (message.type === 'agentEvent') {
      execution.context.emit(message.event)
      return
    }

    clearTimeout(execution.startTimer)
    this.executions.delete(message.executionId)
    execution.resolveCompletion(message.result)
  }

  /** Завершает все ходы ошибкой после падения или остановки worker. */
  fail(message: string): void {
    for (const [executionId, execution] of this.executions) {
      clearTimeout(execution.startTimer)
      const error = new Error(message)
      execution.rejectStart(error)
      execution.resolveCompletion({
        status: 'failed',
        error: adapterError(message),
      })
      this.executions.delete(executionId)
    }
    for (const control of this.controls.values()) {
      control.reject(new Error(message))
    }
    this.controls.clear()
  }

  /** Отправляет команду cancel или respond и ждёт подтверждения worker. */
  private control(executionId: string): Promise<void> {
    if (!this.executions.has(executionId)) {
      return Promise.resolve()
    }
    const callId = this.takeCallId()
    return this.sendControl(callId, {
      type: 'agentCancel',
      adapterId: this.id,
      executionId,
      callId,
    })
  }

  /** Передаёт ответ на запрос инструмента в выполняющийся worker. */
  private respond(
    executionId: string,
    requestId: string,
    response: AgentRequestResponse,
  ): Promise<void> {
    if (!this.executions.has(executionId)) {
      return Promise.reject(new Error('Выполнение адаптера уже завершено'))
    }
    const callId = this.takeCallId()
    return this.sendControl(callId, {
      type: 'agentRespond',
      adapterId: this.id,
      executionId,
      callId,
      requestId,
      response,
    })
  }

  /** Регистрирует ожидающий ответ worker запрос и отправляет его через канал. */
  private sendControl(
    callId: number,
    message: WorkerAgentInput,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.controls.delete(callId)
        reject(new Error('Worker не подтвердил управляющую команду вовремя'))
      }, this.operationTimeoutMs)

      timer.unref()
      this.controls.set(callId, {
        resolve: () => {
          clearTimeout(timer)
          resolve()
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      this.postMessage(message)
    })
  }

  /** Ошибка запуска одного выполнения не должна оставлять остальные ожидания открытыми. */
  private failExecution(executionId: string, message: string): void {
    const execution = this.executions.get(executionId)
    if (execution === undefined) {
      return
    }
    clearTimeout(execution.startTimer)
    this.executions.delete(executionId)
    execution.rejectStart(new Error(message))
    execution.resolveCompletion({
      status: 'failed',
      error: adapterError(message),
    })
  }

  /** Выдаёт монотонный идентификатор управляющей команды в пределах адаптера. */
  private takeCallId(): number {
    const callId = this.nextCallId
    this.nextCallId += 1
    return callId
  }
}

/** Создаёт нормализованную ошибку адаптера для аварийного завершения worker. */
function adapterError(message: string): AgentError {
  return { code: 'adapter_error', message, diagnostic: message }
}
