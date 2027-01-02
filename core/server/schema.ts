import SchemaBuilder from '@pothos/core'
import { GraphQLError } from 'graphql'

import type { AgentTaskRuntime } from '../agents/AgentTaskRuntime'
import type { AgentActivityBus } from '../agents/AgentActivityBus'
import type { AgentMessageRuntime } from '../agents/AgentMessageRuntime'
import type {
  AgentProviderPool,
  AgentProviderManagerEntry,
} from '../agents/AgentProviderPool'
import type {
  AgentConfigService,
  AgentConfigState,
  AgentConfigurationView,
} from '../agents/AgentConfigService'
import type { AgentService } from '../agents/AgentService'
import type { Agent } from '../agents/AgentService'
import { CoreCodexThreadNotFoundError } from '../codex/CoreCodexManager'
import {
  selectAgentDialogs,
  type CoreAgentDialogSort,
  type CoreAgentDialogSource,
  type CoreCodexThreadMessage,
  type CoreCodexThreadSummary,
} from '../codex/codexThreads'
import {
  hasRolloutTraceBundles,
  readRolloutTraceRequests,
  type CoreCodexInferenceRequest,
} from '../codex/rolloutTraces'
import type {
  AgentProviderModel,
  AgentProviderModelCatalog,
  ProviderModelService,
} from '../agents/ProviderModelService'
import type {
  DesktopShortcut,
  DesktopShortcutService,
} from '../agents/DesktopShortcutService'
import {
  agentConfigSchema,
  agentSettingsSchema,
} from '../agents/agentConfigSchema'
import type {
  AgentCapabilities,
  AgentError,
  AgentJsonValue,
  AgentMessage,
  AgentProvider,
  AgentRequestResponse,
  AgentTask,
  AgentTaskEvent,
  AgentTurn,
} from '../agents/contracts'
import type {
  AgentActivityEvent,
  AgentMessageInvocation,
  AgentMessageResult,
} from '../agents/messageContracts'
import type {
  PluginJsonValue,
  ServerPluginDiscoveryIssue,
  ServerPluginState,
} from '../contracts/server'
import type { PluginSupervisor } from './PluginSupervisor'
import { resolveAgentAddress } from './agentAddress'

interface AgentTaskChange {
  readonly sequence: number
  readonly task: AgentTask
}

interface AgentSchemaView {
  readonly agent: Agent
  readonly configurationName: string
  readonly configurationFolder: string | null
}

/** Диалог агента для GraphQL: метаданные треда, id агента и сообщения переписки. */
interface AgentDialogView extends CoreCodexThreadSummary {
  readonly agentId: string
  readonly messages: readonly CoreCodexThreadMessage[]
  /** Предупреждение, если часть истории не удалось прочитать. */
  readonly warning?: string
}

/** Зависимости единой GraphQL-схемы ядра. */
export interface CoreSchemaOptions {
  readonly supervisor: PluginSupervisor
  readonly agentRuntime?: AgentTaskRuntime
  readonly agentMessageRuntime?: AgentMessageRuntime
  readonly agentActivityBus?: AgentActivityBus
  readonly agentService?: AgentService
  readonly agentConfigService?: AgentConfigService
  readonly agentProviderPool?: AgentProviderPool
  readonly providerModelService?: ProviderModelService
  readonly desktopShortcutService?: DesktopShortcutService
}

type AgentMessageReply = Extract<
  AgentMessageResult,
  { readonly status: 'succeeded' }
>

/** Подписывает GraphQL-клиент на поток с восстановлением хвоста по sequence. */
async function* subscribeToAgentActivity(
  bus: AgentActivityBus,
  options: {
    readonly afterSequence?: number
    readonly providerId?: string
    readonly sessionId?: string
  },
): AsyncGenerator<AgentActivityEvent> {
  const queue: AgentActivityEvent[] = []
  let wake: ((event: AgentActivityEvent) => void) | undefined
  const matches = (event: AgentActivityEvent): boolean =>
    (options.providerId === undefined ||
      event.providerId === options.providerId) &&
    (options.sessionId === undefined || event.sessionId === options.sessionId)

  const unsubscribe = bus.subscribe((event) => {
    if (!matches(event)) {
      return
    }
    if (wake === undefined) {
      queue.push(event)
      return
    }

    const resolve = wake
    wake = undefined
    resolve(event)
  })

  const replay = bus.list({
    afterSequence: options.afterSequence ?? 0,
    ...(options.providerId === undefined
      ? {}
      : { providerId: options.providerId }),
    ...(options.sessionId === undefined
      ? {}
      : { sessionId: options.sessionId }),
    limit: 5_000,
  })

  try {
    for (const event of replay) {
      yield event
    }

    while (true) {
      const queued = queue.shift()
      if (queued !== undefined) {
        yield queued
        continue
      }
      yield await new Promise<AgentActivityEvent>((resolve) => {
        wake = resolve
      })
    }
  } finally {
    unsubscribe()
  }
}

/** Подписывается на состояния плагинов и корректно отменяет подписку при закрытии потока. */
async function* subscribeToPluginStates(
  supervisor: PluginSupervisor,
): AsyncGenerator<ServerPluginState> {
  const queue: ServerPluginState[] = []
  let wake: ((value: ServerPluginState) => void) | undefined
  const unsubscribe = supervisor.subscribe((state) => {
    if (wake === undefined) {
      queue.push(state)
      return
    }

    const resolve = wake
    wake = undefined
    resolve(state)
  })

  try {
    while (true) {
      const queued = queue.shift()

      if (queued !== undefined) {
        yield queued
        continue
      }

      yield await new Promise<ServerPluginState>((resolve) => {
        wake = resolve
      })
    }
  } finally {
    unsubscribe()
  }
}

/** Подписывает GraphQL-клиент на нормализованный журнал с восстановлением хвоста. */
async function* subscribeToAgentEvents(
  runtime: AgentTaskRuntime,
  taskId: string | undefined,
  afterSequence: number,
): AsyncGenerator<AgentTaskEvent> {
  yield* runtime.subscribe({
    ...(taskId === undefined ? {} : { taskId }),
    afterSequence,
  })
}

/** Передаёт состояние задачи вместе с sequence события, которое его вызвало. */
async function* subscribeToAgentTasks(
  runtime: AgentTaskRuntime,
  taskId: string | undefined,
  afterSequence: number,
): AsyncGenerator<AgentTaskChange> {
  for await (const event of subscribeToAgentEvents(
    runtime,
    taskId,
    afterSequence,
  )) {
    const task = runtime.getTask(event.taskId)
    if (task !== undefined) {
      yield { sequence: event.sequence, task }
    }
  }
}

/** Создаёт единую Pothos-схему ядра для запросов, мутаций и WebSocket-подписок. */
export const createCoreSchema = ({
  supervisor,
  agentRuntime,
  agentMessageRuntime,
  agentActivityBus,
  agentService,
  agentConfigService,
  agentProviderPool,
  providerModelService,
  desktopShortcutService,
}: CoreSchemaOptions) => {
  const builder = new SchemaBuilder<{
    Scalars: { JSON: { Input: PluginJsonValue; Output: PluginJsonValue } }
  }>({})

  builder.scalarType('JSON', {
    serialize: (value) => value,
    parseValue: (value) => value as PluginJsonValue,
  })

  const pluginStatus = builder.enumType('ServerPluginStatus', {
    values: {
      STOPPED: { value: 'stopped' },
      STARTING: { value: 'starting' },
      READY: { value: 'ready' },
      FAILED: { value: 'failed' },
    } as const,
  })

  const pluginState = builder.objectRef<ServerPluginState>('ServerPlugin')
  const pluginIssue =
    builder.objectRef<ServerPluginDiscoveryIssue>('ServerPluginIssue')

  pluginState.implement({
    fields: (field) => ({
      commands: field.field({
        type: ['String'],
        resolve: (plugin) => plugin.commands,
      }),
      error: field.string({
        nullable: true,
        resolve: (plugin) => plugin.error ?? null,
      }),
      id: field.string({ resolve: (plugin) => plugin.id }),
      name: field.string({ resolve: (plugin) => plugin.name }),
      status: field.field({
        type: pluginStatus,
        resolve: (plugin) => plugin.status,
      }),
      updatedAt: field.string({ resolve: (plugin) => plugin.updatedAt }),
      version: field.string({ resolve: (plugin) => plugin.version }),
    }),
  })

  pluginIssue.implement({
    fields: (field) => ({
      message: field.string({ resolve: (issue) => issue.message }),
      pluginId: field.string({ resolve: (issue) => issue.pluginId }),
    }),
  })

  const agentTaskStatus = builder.enumType('AgentTaskStatus', {
    values: {
      QUEUED: { value: 'queued' },
      RUNNING: { value: 'running' },
      WAITING_APPROVAL: { value: 'waiting_approval' },
      WAITING_INPUT: { value: 'waiting_input' },
      SUCCEEDED: { value: 'succeeded' },
      FAILED: { value: 'failed' },
      CANCELLED: { value: 'cancelled' },
      INTERRUPTED: { value: 'interrupted' },
    } as const,
  })

  const agentTurnStatus = builder.enumType('AgentTurnStatus', {
    values: {
      QUEUED: { value: 'queued' },
      RUNNING: { value: 'running' },
      WAITING_APPROVAL: { value: 'waiting_approval' },
      WAITING_INPUT: { value: 'waiting_input' },
      SUCCEEDED: { value: 'succeeded' },
      FAILED: { value: 'failed' },
      CANCELLED: { value: 'cancelled' },
      INTERRUPTED: { value: 'interrupted' },
    } as const,
  })

  const agentMessageInvocationStatus = builder.enumType(
    'AgentMessageInvocationStatus',
    {
      values: {
        RUNNING: { value: 'running' },
        SUCCEEDED: { value: 'succeeded' },
        FAILED: { value: 'failed' },
        CANCELLED: { value: 'cancelled' },
        INTERRUPTED: { value: 'interrupted' },
      } as const,
    },
  )

  const agentActivityType = builder.enumType('AgentActivityType', {
    values: {
      MESSAGE_ACCEPTED: { value: 'message.accepted' },
      TURN_STARTED: { value: 'turn.started' },
      TURN_COMPLETED: { value: 'turn.completed' },
      ITEM_STARTED: { value: 'item.started' },
      ITEM_DELTA: { value: 'item.delta' },
      ITEM_COMPLETED: { value: 'item.completed' },
      INTERACTION_REQUESTED: { value: 'interaction.requested' },
      SESSION_CHANGED: { value: 'session.changed' },
      PROGRESS: { value: 'progress' },
      WARNING: { value: 'warning' },
      MESSAGE_COMPLETED: { value: 'message.completed' },
      MESSAGE_FAILED: { value: 'message.failed' },
      TOKEN_USAGE: { value: 'token.usage' },
      TASK_EVENT: { value: 'task.event' },
    } as const,
  })

  const agentActivitySource = builder.enumType('AgentActivitySource', {
    values: {
      MESSAGE: { value: 'message' },
      TASK: { value: 'task' },
    } as const,
  })

  const agentDialogSortField = builder.enumType('AgentDialogSortField', {
    values: {
      UPDATED_AT: { value: 'updatedAt' },
      CREATED_AT: { value: 'createdAt' },
      TOKENS_USED: { value: 'tokensUsed' },
      TITLE: { value: 'title' },
    } as const,
  })

  const agentDialogSortDirection = builder.enumType(
    'AgentDialogSortDirection',
    {
      values: {
        ASC: { value: 'asc' },
        DESC: { value: 'desc' },
      } as const,
    },
  )

  const agentDialogSortInput = builder.inputType('AgentDialogSortInput', {
    fields: (input) => ({
      field: input.field({
        type: agentDialogSortField,
        required: true,
      }),
      direction: input.field({
        type: agentDialogSortDirection,
        required: true,
      }),
    }),
  })

  const agentActor = builder.objectRef<AgentTask['initiator']>('AgentActor')
  const agentError = builder.objectRef<AgentError>('AgentError')
  const agentMessageRef = builder.objectRef<AgentMessage>('AgentMessage')
  const agentTurnRef = builder.objectRef<AgentTurn>('AgentTurn')
  const agentTaskRef = builder.objectRef<AgentTask>('AgentTask')
  const agentEventRef = builder.objectRef<AgentTaskEvent>('AgentTaskEvent')
  const agentCapabilitiesRef =
    builder.objectRef<AgentCapabilities>('AgentCapabilities')

  const agentRef = builder.objectRef<AgentSchemaView>('Agent')
  const agentDialogRef = builder.objectRef<AgentDialogView>('AgentDialog')
  const agentDialogMessageRef =
    builder.objectRef<CoreCodexThreadMessage>('AgentDialogMessage')

  const agentInferenceRequestRef = builder.objectRef<CoreCodexInferenceRequest>(
    'AgentInferenceRequest',
  )

  const agentConfigurationRef =
    builder.objectRef<AgentConfigurationView>('AgentConfiguration')

  const agentConfigStateRef =
    builder.objectRef<AgentConfigState>('AgentConfigState')

  const agentModelRef = builder.objectRef<AgentProviderModel>('AgentModel')
  const agentModelCatalogRef =
    builder.objectRef<AgentProviderModelCatalog>('AgentModelCatalog')

  const desktopShortcutRef =
    builder.objectRef<DesktopShortcut>('DesktopShortcut')

  const agentProviderRef = builder.objectRef<AgentProvider>('AgentProvider')
  const agentTaskChangeRef =
    builder.objectRef<AgentTaskChange>('AgentTaskChange')

  const agentMessageReplyRef =
    builder.objectRef<AgentMessageReply>('AgentMessageReply')

  const agentMessageInvocationRef = builder.objectRef<AgentMessageInvocation>(
    'AgentMessageInvocation',
  )

  const agentActivityEventRef =
    builder.objectRef<AgentActivityEvent>('AgentActivityEvent')

  agentActor.implement({
    fields: (field) => ({
      id: field.string({ resolve: (actor) => actor.id }),
      kind: field.string({ resolve: (actor) => actor.kind }),
    }),
  })

  agentError.implement({
    fields: (field) => ({
      code: field.string({ resolve: (error) => error.code }),
      diagnostic: field.string({
        nullable: true,
        resolve: (error) => error.diagnostic ?? null,
      }),
      message: field.string({ resolve: (error) => error.message }),
    }),
  })

  agentMessageRef.implement({
    fields: (field) => ({
      createdAt: field.string({ resolve: (message) => message.createdAt }),
      id: field.string({ resolve: (message) => message.id }),
      role: field.string({ resolve: (message) => message.role }),
      text: field.string({ resolve: (message) => message.text }),
    }),
  })

  agentTurnRef.implement({
    fields: (field) => ({
      completedAt: field.string({
        nullable: true,
        resolve: (turn) => turn.completedAt ?? null,
      }),
      createdAt: field.string({ resolve: (turn) => turn.createdAt }),
      error: field.field({
        type: agentError,
        nullable: true,
        resolve: (turn) => turn.error ?? null,
      }),
      id: field.string({ resolve: (turn) => turn.id }),
      input: field.string({ resolve: (turn) => turn.input }),
      result: field.string({
        nullable: true,
        resolve: (turn) => turn.result ?? null,
      }),
      startedAt: field.string({
        nullable: true,
        resolve: (turn) => turn.startedAt ?? null,
      }),
      status: field.field({
        type: agentTurnStatus,
        resolve: (turn) => turn.status,
      }),
    }),
  })

  agentTaskRef.implement({
    fields: (field) => ({
      activeTurnId: field.string({
        nullable: true,
        resolve: (task) => task.activeTurnId ?? null,
      }),
      adapterId: field.string({ resolve: (task) => task.adapterId }),
      config: field.field({
        type: 'JSON',
        resolve: (task) => task.config,
      }),
      createdAt: field.string({ resolve: (task) => task.createdAt }),
      error: field.field({
        type: agentError,
        nullable: true,
        resolve: (task) => task.error ?? null,
      }),
      id: field.string({ resolve: (task) => task.id }),
      initiator: field.field({
        type: agentActor,
        resolve: (task) => task.initiator,
      }),
      messages: field.field({
        type: [agentMessageRef],
        resolve: (task) => task.messages,
      }),
      agentId: field.string({ resolve: (task) => task.providerId }),
      result: field.string({
        nullable: true,
        resolve: (task) => task.result ?? null,
      }),
      sessionId: field.string({
        nullable: true,
        resolve: (task) => task.sessionId ?? null,
      }),
      status: field.field({
        type: agentTaskStatus,
        resolve: (task) => task.status,
      }),
      title: field.string({ resolve: (task) => task.title }),
      turns: field.field({
        type: [agentTurnRef],
        resolve: (task) => task.turns,
      }),
      updatedAt: field.string({ resolve: (task) => task.updatedAt }),
      visibility: field.string({ resolve: (task) => task.visibility }),
    }),
  })

  agentEventRef.implement({
    fields: (field) => ({
      createdAt: field.string({ resolve: (event) => event.createdAt }),
      id: field.string({ resolve: (event) => event.id }),
      payload: field.field({
        type: 'JSON',
        resolve: (event) => event.payload,
      }),
      sequence: field.int({ resolve: (event) => event.sequence }),
      taskId: field.string({ resolve: (event) => event.taskId }),
      turnId: field.string({
        nullable: true,
        resolve: (event) => event.turnId ?? null,
      }),
      type: field.string({ resolve: (event) => event.type }),
    }),
  })

  agentMessageReplyRef.implement({
    fields: (field) => ({
      content: field.string({ resolve: (reply) => reply.content }),
      invocationId: field.string({ resolve: (reply) => reply.invocationId }),
      agentId: field.string({ resolve: (reply) => reply.providerId }),
      sessionId: field.string({
        nullable: true,
        resolve: (reply) => reply.sessionId ?? null,
      }),
    }),
  })

  agentMessageInvocationRef.implement({
    fields: (field) => ({
      clientRequestId: field.string({
        nullable: true,
        resolve: (invocation) => invocation.clientRequestId ?? null,
      }),
      createdAt: field.string({
        resolve: (invocation) => invocation.createdAt,
      }),
      error: field.field({
        type: agentError,
        nullable: true,
        resolve: (invocation) => invocation.error ?? null,
      }),
      id: field.string({ resolve: (invocation) => invocation.id }),
      agentId: field.string({
        resolve: (invocation) => invocation.providerId,
      }),
      result: field.string({
        nullable: true,
        resolve: (invocation) => invocation.result ?? null,
      }),
      sessionId: field.string({
        nullable: true,
        resolve: (invocation) => invocation.sessionId ?? null,
      }),
      status: field.field({
        type: agentMessageInvocationStatus,
        resolve: (invocation) => invocation.status,
      }),
      updatedAt: field.string({
        resolve: (invocation) => invocation.updatedAt,
      }),
    }),
  })

  agentActivityEventRef.implement({
    fields: (field) => ({
      createdAt: field.string({ resolve: (event) => event.createdAt }),
      invocationId: field.string({
        nullable: true,
        resolve: (event) => event.invocationId ?? null,
      }),
      itemId: field.string({
        nullable: true,
        resolve: (event) => event.itemId ?? null,
      }),
      itemType: field.string({
        nullable: true,
        resolve: (event) => event.itemType ?? null,
      }),
      payload: field.field({
        type: 'JSON',
        resolve: (event) => event.payload,
      }),
      agentId: field.string({
        nullable: true,
        resolve: (event) => event.providerId ?? null,
      }),
      sequence: field.int({ resolve: (event) => event.sequence }),
      sessionId: field.string({
        nullable: true,
        resolve: (event) => event.sessionId ?? null,
      }),
      source: field.field({
        type: agentActivitySource,
        resolve: (event) => event.source,
      }),
      taskId: field.string({
        nullable: true,
        resolve: (event) => event.taskId ?? null,
      }),
      turnId: field.string({
        nullable: true,
        resolve: (event) => event.turnId ?? null,
      }),
      type: field.field({
        type: agentActivityType,
        resolve: (event) => event.type,
      }),
    }),
  })

  agentCapabilitiesRef.implement({
    fields: (field) => ({
      approvals: field.boolean({ resolve: (value) => value.approvals }),
      cancellation: field.boolean({ resolve: (value) => value.cancellation }),
      continuation: field.boolean({ resolve: (value) => value.continuation }),
      toolCalls: field.boolean({ resolve: (value) => value.toolCalls }),
      userInput: field.boolean({ resolve: (value) => value.userInput }),
    }),
  })

  agentConfigStateRef.implement({
    fields: (field) => ({
      config: field.field({
        type: 'JSON',
        resolve: (state) => state.config as unknown as PluginJsonValue,
      }),
      configText: field.string({ resolve: (state) => state.configText }),
      exists: field.boolean({ resolve: (state) => state.exists }),
      issues: field.field({
        type: ['String'],
        resolve: (state) => state.issues,
      }),
    }),
  })

  agentConfigurationRef.implement({
    fields: (field) => ({
      config: field.field({
        type: 'JSON',
        resolve: (view) => view.state.config as unknown as PluginJsonValue,
      }),
      configText: field.string({ resolve: (view) => view.state.configText }),
      createdAt: field.string({
        resolve: (view) => view.configuration.createdAt,
      }),
      filePath: field.string({ resolve: (view) => view.filePath }),
      folder: field.string({
        nullable: true,
        resolve: (view) => view.configuration.folder,
      }),
      id: field.string({ resolve: (view) => view.configuration.id }),
      issues: field.field({
        type: ['String'],
        resolve: (view) => view.state.issues,
      }),
      name: field.string({ resolve: (view) => view.configuration.name }),
      updatedAt: field.string({
        resolve: (view) => view.configuration.updatedAt,
      }),
    }),
  })

  agentModelRef.implement({
    fields: (field) => ({
      contextLength: field.int({
        nullable: true,
        resolve: (model) => model.contextLength ?? null,
      }),
      id: field.string({ resolve: (model) => model.id }),
      name: field.string({ resolve: (model) => model.name }),
    }),
  })

  agentModelCatalogRef.implement({
    fields: (field) => ({
      error: field.string({
        nullable: true,
        resolve: (catalog) => catalog.error ?? null,
      }),
      models: field.field({
        type: [agentModelRef],
        resolve: (catalog) => catalog.models,
      }),
    }),
  })

  agentRef.implement({
    fields: (field) => ({
      configId: field.string({ resolve: (view) => view.agent.configId }),
      configFolder: field.string({
        nullable: true,
        resolve: (view) => view.configurationFolder,
      }),
      configName: field.string({
        resolve: (view) => view.configurationName,
      }),
      createdAt: field.string({ resolve: (view) => view.agent.createdAt }),
      id: field.string({ resolve: (view) => view.agent.id }),
      name: field.string({ resolve: (view) => view.agent.name }),
      settings: field.field({
        type: 'JSON',
        resolve: (view) => view.agent.settings as unknown as PluginJsonValue,
      }),
      updatedAt: field.string({ resolve: (view) => view.agent.updatedAt }),
    }),
  })

  agentDialogMessageRef.implement({
    fields: (field) => ({
      createdAt: field.string({
        nullable: false,
        resolve: (message) => message.createdAt,
      }),
      role: field.string({
        nullable: false,
        resolve: (message) => message.role,
      }),
      text: field.string({
        nullable: false,
        resolve: (message) => message.text,
      }),
    }),
  })

  agentInferenceRequestRef.implement({
    fields: (field) => ({
      attempt: field.int({ resolve: (request) => request.attempt }),
      body: field.string({ resolve: (request) => request.body }),
      createdAt: field.string({ resolve: (request) => request.createdAt }),
      id: field.string({ resolve: (request) => request.id }),
      traceId: field.string({ resolve: (request) => request.traceId }),
      turnId: field.string({
        nullable: true,
        resolve: (request) => request.turnId ?? null,
      }),
    }),
  })

  agentDialogRef.implement({
    fields: (field) => ({
      agentId: field.string({ resolve: (dialog) => dialog.agentId }),
      createdAt: field.string({ resolve: (dialog) => dialog.createdAt }),
      id: field.string({ resolve: (dialog) => dialog.id }),
      messages: field.field({
        type: [agentDialogMessageRef],
        nullable: false,
        resolve: (dialog) => dialog.messages,
      }),
      preview: field.string({ resolve: (dialog) => dialog.preview }),
      title: field.string({
        nullable: true,
        resolve: (dialog) => dialog.title,
      }),
      tokensUsed: field.int({ resolve: (dialog) => dialog.tokensUsed }),
      updatedAt: field.string({ resolve: (dialog) => dialog.updatedAt }),
      warning: field.string({
        nullable: true,
        resolve: (dialog) => dialog.warning ?? null,
      }),
    }),
  })

  desktopShortcutRef.implement({
    fields: (field) => ({
      createdAt: field.string({ resolve: (shortcut) => shortcut.createdAt }),
      icon: field.string({ resolve: (shortcut) => shortcut.icon }),
      id: field.string({ resolve: (shortcut) => shortcut.id }),
      order: field.int({ resolve: (shortcut) => shortcut.order }),
      targetId: field.string({ resolve: (shortcut) => shortcut.targetId }),
      targetKind: field.string({ resolve: (shortcut) => shortcut.targetKind }),
      title: field.string({ resolve: (shortcut) => shortcut.title }),
      updatedAt: field.string({ resolve: (shortcut) => shortcut.updatedAt }),
    }),
  })

  agentProviderRef.implement({
    fields: (field) => ({
      adapterId: field.string({ resolve: (provider) => provider.adapterId }),
      available: field.boolean({ resolve: (provider) => provider.available }),
      capabilities: field.field({
        type: agentCapabilitiesRef,
        resolve: (provider) => provider.capabilities,
      }),
      configFields: field.field({
        type: 'JSON',
        resolve: (provider) => providerConfigFieldsJson(provider),
      }),
      description: field.string({
        resolve: (provider) => provider.description,
      }),
      id: field.string({ resolve: (provider) => provider.id }),
      title: field.string({ resolve: (provider) => provider.title }),
      unavailableReason: field.string({
        nullable: true,
        resolve: (provider) => provider.unavailableReason ?? null,
      }),
    }),
  })

  agentTaskChangeRef.implement({
    fields: (field) => ({
      sequence: field.int({ resolve: (change) => change.sequence }),
      task: field.field({
        type: agentTaskRef,
        resolve: (change) => change.task,
      }),
    }),
  })

  builder.queryType({
    fields: (field) => ({
      agent: field.field({
        type: agentRef,
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const configurations = requireAgentConfigService(agentConfigService)
            return buildAgentView(
              configurations,
              await service.require(args.id),
            )
          }),
      }),
      agentConfigDraft: field.field({
        type: agentConfigStateRef,
        args: { folder: field.arg({ type: 'String' }) },
        resolve: (_parent, args) =>
          executeAgentCommand(() =>
            requireAgentConfigService(agentConfigService).configDraft(
              args.folder ?? undefined,
            ),
          ),
      }),
      agentConfig: field.field({
        type: agentConfigurationRef,
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentConfigService(agentConfigService)
            return service.view(await service.require(args.id))
          }),
      }),
      agentConfigs: field.field({
        type: [agentConfigurationRef],
        resolve: () =>
          executeAgentCommand(async () => {
            const service = requireAgentConfigService(agentConfigService)
            const configurations = await service.list()
            return Promise.all(
              configurations.map((configuration) =>
                service.view(configuration),
              ),
            )
          }),
      }),
      agentConfigSchema: field.field({
        type: 'JSON',
        resolve: () => agentConfigSchema as unknown as PluginJsonValue,
      }),
      agentSettingsSchema: field.field({
        type: 'JSON',
        resolve: () => agentSettingsSchema as unknown as PluginJsonValue,
      }),
      providerModels: field.field({
        type: agentModelCatalogRef,
        args: {
          baseUrl: field.arg({ type: 'String', required: true }),
          envKey: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(() =>
            requireProviderModelService(providerModelService).list({
              baseUrl: args.baseUrl,
              ...(args.envKey === undefined || args.envKey === null
                ? {}
                : { envKey: args.envKey }),
            }),
          ),
      }),
      agentMessageInvocation: field.field({
        type: agentMessageInvocationRef,
        nullable: true,
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          requireAgentMessageRuntime(agentMessageRuntime).getInvocation(
            args.id,
          ) ?? null,
      }),
      agentMessageInvocations: field.field({
        type: [agentMessageInvocationRef],
        args: {
          activeOnly: field.arg({ type: 'Boolean' }),
          limit: field.arg({ type: 'Int' }),
          sessionId: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          requireAgentMessageRuntime(agentMessageRuntime).listInvocations({
            ...(args.sessionId === undefined || args.sessionId === null
              ? {}
              : { sessionId: args.sessionId }),
            ...(args.activeOnly === undefined || args.activeOnly === null
              ? {}
              : { activeOnly: args.activeOnly }),
            ...(args.limit === undefined || args.limit === null
              ? {}
              : { limit: args.limit }),
          }),
      }),
      agentProviders: field.field({
        type: [agentProviderRef],
        resolve: () =>
          requireAgentRuntime(agentRuntime).registry.listProviders(),
      }),
      agents: field.field({
        type: [agentRef],
        resolve: () =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const configurations = requireAgentConfigService(agentConfigService)
            const agents = await service.list()
            return Promise.all(
              agents.map((agent) => buildAgentView(configurations, agent)),
            )
          }),
      }),
      agentDialogs: field.field({
        type: [agentDialogRef],
        args: {
          agentId: field.arg({ type: 'String' }),
          sort: field.arg({ type: agentDialogSortInput, required: true }),
          limit: field.arg({ type: 'Int' }),
          offset: field.arg({ type: 'Int' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const sources = await resolveAgentDialogSources({
              pool: requireAgentProviderPool(agentProviderPool),
              service: requireAgentService(agentService),
              agentId: args.agentId,
            })

            return selectAgentDialogs(sources, {
              ...(args.agentId === undefined || args.agentId === null
                ? {}
                : { agentId: args.agentId }),
              sort: {
                field: args.sort.field,
                direction: args.sort.direction,
              } satisfies CoreAgentDialogSort,
              offset: normalizeAgentDialogsOffset(args.offset),
              limit: normalizeAgentDialogsLimit(args.limit),
            }).map((dialog) => ({ ...dialog, messages: [] }))
          }),
      }),
      agentDialog: field.field({
        type: agentDialogRef,
        nullable: true,
        args: {
          agentId: field.arg({ type: 'String', required: true }),
          dialogId: field.arg({ type: 'String', required: true }),
          limit: field.arg({ type: 'Int' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const agent = await service.get(args.agentId)
            if (agent === undefined) {
              throw new GraphQLError(`Агент ${args.agentId} не найден`, {
                extensions: { code: 'not_found' },
              })
            }
            const manager = requireAgentProviderPool(
              agentProviderPool,
            ).managerFor(agent.id)

            if (manager === undefined) {
              throw new GraphQLError(
                `Не удалось получить диалог агента: провайдер Codex для агента ${agent.id} не настроен`,
                { extensions: { code: 'adapter_error' } },
              )
            }
            try {
              const history = await manager.readThread({
                agentId: agent.id,
                threadId: args.dialogId,
                limit: normalizeAgentDialogMessagesLimit(args.limit),
              })

              return {
                ...history.thread,
                agentId: agent.id,
                messages: history.messages,
                ...(history.warning === undefined
                  ? {}
                  : { warning: history.warning }),
              }
            } catch (error) {
              if (error instanceof CoreCodexThreadNotFoundError) {
                throw new GraphQLError(`Диалог ${args.dialogId} не найден`, {
                  extensions: { code: 'not_found' },
                })
              }
              throw new GraphQLError(
                `Не удалось получить диалог агента: ${error instanceof Error ? error.message : String(error)}`,
                { extensions: { code: 'adapter_error' } },
              )
            }
          }),
      }),
      agentDialogInferenceRequests: field.field({
        type: [agentInferenceRequestRef],
        args: {
          agentId: field.arg({ type: 'String', required: true }),
          dialogId: field.arg({ type: 'String', required: true }),
          limit: field.arg({ type: 'Int' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const agent = await service.get(args.agentId)
            if (agent === undefined) {
              throw new GraphQLError(`Агент ${args.agentId} не найден`, {
                extensions: { code: 'not_found' },
              })
            }
            const manager = requireAgentProviderPool(
              agentProviderPool,
            ).managerFor(agent.id)

            if (manager === undefined) {
              throw new GraphQLError(
                `Не удалось получить запросы к модели: провайдер Codex для агента ${agent.id} не настроен`,
                { extensions: { code: 'adapter_error' } },
              )
            }
            if (
              !(await hasRolloutTraceBundles({
                homeDirectory: manager.homeDirectory,
                threadId: args.dialogId,
              }))
            ) {
              return []
            }

            try {
              // Бандлы лежат в общем CODEX_HOME конфигурации, поэтому
              // принадлежность треда агенту проверяется до отдачи тел запросов.
              await manager.readThread({
                agentId: agent.id,
                threadId: args.dialogId,
                limit: 0,
              })
            } catch (error) {
              if (error instanceof CoreCodexThreadNotFoundError) {
                throw new GraphQLError(`Диалог ${args.dialogId} не найден`, {
                  extensions: { code: 'not_found' },
                })
              }
              throw new GraphQLError(
                `Не удалось прочитать запросы к модели: ${error instanceof Error ? error.message : String(error)}`,
                { extensions: { code: 'adapter_error' } },
              )
            }

            try {
              return await readRolloutTraceRequests({
                homeDirectory: manager.homeDirectory,
                threadId: args.dialogId,
                ...(args.limit === undefined || args.limit === null
                  ? {}
                  : { limit: args.limit }),
              })
            } catch (error) {
              throw new GraphQLError(
                `Не удалось прочитать запросы к модели: ${error instanceof Error ? error.message : String(error)}`,
                { extensions: { code: 'adapter_error' } },
              )
            }
          }),
      }),
      agentTask: field.field({
        type: agentTaskRef,
        nullable: true,
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) => {
          const runtime = requireAgentRuntime(agentRuntime)
          const task = runtime.getTask(args.id)
          return task === undefined ? null : publicAgentTask(runtime, task)
        },
      }),
      agentTaskEvents: field.field({
        type: [agentEventRef],
        args: {
          afterSequence: field.arg({ type: 'Int', defaultValue: 0 }),
          limit: field.arg({ type: 'Int', defaultValue: 1_000 }),
          taskId: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          requireAgentRuntime(agentRuntime).listEvents(
            args.taskId ?? undefined,
            args.afterSequence ?? 0,
            args.limit ?? 1_000,
          ),
      }),
      agentTasks: field.field({
        type: [agentTaskRef],
        args: {
          agentId: field.arg({ type: 'String' }),
          limit: field.arg({ type: 'Int', defaultValue: 100 }),
          status: field.arg({ type: agentTaskStatus }),
        },
        resolve: async (_parent, args) => {
          const runtime = requireAgentRuntime(agentRuntime)
          const providerId = await resolveOptionalAgentAddress(
            agentService,
            args.agentId,
          )

          return runtime
            .listTasks({
              ...(providerId === undefined ? {} : { providerId }),
              ...(args.status === undefined || args.status === null
                ? {}
                : { status: args.status }),
              limit: args.limit ?? 100,
            })
            .map((task) => publicAgentTask(runtime, task))
        },
      }),
      desktopShortcuts: field.field({
        type: [desktopShortcutRef],
        resolve: () =>
          executeAgentCommand(() =>
            requireDesktopShortcutService(desktopShortcutService).list(),
          ),
      }),
      pluginIssues: field.field({
        type: [pluginIssue],
        resolve: () => supervisor.getIssues(),
      }),
      plugins: field.field({
        type: [pluginState],
        resolve: () => supervisor.list(),
      }),
    }),
  })

  builder.mutationType({
    fields: (field) => ({
      cancelAgentTask: field.field({
        type: agentTaskRef,
        args: {
          clientRequestId: field.arg({ type: 'String', required: true }),
          taskId: field.arg({ type: 'String', required: true }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const runtime = requireAgentRuntime(agentRuntime)
            const task = await runtime.cancelTask({
              clientRequestId: args.clientRequestId,
              taskId: args.taskId,
              actor: localApiActor,
            })

            return publicAgentTask(runtime, task)
          }),
      }),
      cancelAgentMessage: field.field({
        type: agentMessageInvocationRef,
        args: { invocationId: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () =>
            requireAgentMessageRuntime(agentMessageRuntime).cancel(
              args.invocationId,
            ),
          ),
      }),
      sendAgentMessage: field.field({
        type: agentMessageReplyRef,
        args: {
          agentId: field.arg({ type: 'String' }),
          clientRequestId: field.arg({ type: 'String' }),
          config: field.arg({ type: 'JSON' }),
          message: field.arg({ type: 'String', required: true }),
          sessionId: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          executeAgentMessage(async () => {
            const runtime = requireAgentMessageRuntime(agentMessageRuntime)
            const providerId = await resolveMutationProviderId(
              agentService,
              args.agentId,
            )

            const result = await runtime.send({
              providerId,
              message: args.message,
              config: parseAgentConfig(args.config),
              ...(args.clientRequestId === undefined ||
              args.clientRequestId === null
                ? {}
                : { clientRequestId: args.clientRequestId }),
              ...(args.sessionId === undefined || args.sessionId === null
                ? {}
                : { sessionId: args.sessionId }),
            })

            if (result.status !== 'succeeded') {
              throw new GraphQLError(result.error.message, {
                extensions: {
                  code: result.error.code,
                  ...(result.error.diagnostic === undefined
                    ? {}
                    : { diagnostic: result.error.diagnostic }),
                },
              })
            }
            return result
          }),
      }),
      continueAgentTask: field.field({
        type: agentTaskRef,
        args: {
          clientRequestId: field.arg({ type: 'String', required: true }),
          prompt: field.arg({ type: 'String', required: true }),
          taskId: field.arg({ type: 'String', required: true }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const runtime = requireAgentRuntime(agentRuntime)
            const task = await runtime.continueTask({
              clientRequestId: args.clientRequestId,
              prompt: args.prompt,
              taskId: args.taskId,
              actor: localApiActor,
            })

            return publicAgentTask(runtime, task)
          }),
      }),
      createAgentTask: field.field({
        type: agentTaskRef,
        args: {
          agentId: field.arg({ type: 'String' }),
          clientRequestId: field.arg({ type: 'String', required: true }),
          config: field.arg({ type: 'JSON' }),
          prompt: field.arg({ type: 'String', required: true }),
          title: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const runtime = requireAgentRuntime(agentRuntime)
            const providerId = await resolveMutationProviderId(
              agentService,
              args.agentId,
            )

            const task = await runtime.createTask({
              clientRequestId: args.clientRequestId,
              config: parseAgentConfig(args.config),
              prompt: args.prompt,
              providerId,
              ...(args.title === undefined || args.title === null
                ? {}
                : { title: args.title }),
              actor: localApiActor,
            })

            return publicAgentTask(runtime, task)
          }),
      }),
      callPlugin: field.field({
        type: 'JSON',
        args: {
          command: field.arg({ type: 'String', required: true }),
          input: field.arg({ type: 'JSON', required: true }),
          pluginId: field.arg({ type: 'String', required: true }),
        },
        resolve: (_parent, args) => {
          if (args.input === undefined) {
            throw new Error('Для команды плагина необходимо передать input')
          }

          return supervisor.call(args.pluginId, args.command, args.input)
        },
      }),
      createAgent: field.field({
        type: agentRef,
        args: {
          configId: field.arg({ type: 'String', required: true }),
          name: field.arg({ type: 'String', required: true }),
          settings: field.arg({ type: 'JSON' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const configurations = requireAgentConfigService(agentConfigService)
            const agent = await service.create({
              name: args.name,
              configId: args.configId,
              ...(args.settings === undefined || args.settings === null
                ? {}
                : { settings: args.settings }),
            })

            await syncAgentProviders(service, configurations, agentProviderPool)
            return buildAgentView(configurations, agent)
          }),
      }),
      createAgentConfig: field.field({
        type: agentConfigurationRef,
        args: {
          config: field.arg({ type: 'JSON' }),
          configText: field.arg({ type: 'String' }),
          folder: field.arg({ type: 'String' }),
          name: field.arg({ type: 'String', required: true }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentConfigService(agentConfigService)
            const configuration = await service.create({
              name: args.name,
              ...(args.folder === undefined || args.folder === null
                ? {}
                : { folder: args.folder }),
              ...(args.config === undefined || args.config === null
                ? {}
                : { config: args.config }),
              ...(args.configText === undefined || args.configText === null
                ? {}
                : { configText: args.configText }),
            })

            return service.view(configuration)
          }),
      }),
      createDesktopShortcut: field.field({
        type: desktopShortcutRef,
        args: {
          title: field.arg({ type: 'String', required: true }),
          icon: field.arg({ type: 'String', required: true }),
          targetKind: field.arg({ type: 'String', required: true }),
          targetId: field.arg({ type: 'String', required: true }),
          order: field.arg({ type: 'Int' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(() =>
            requireDesktopShortcutService(desktopShortcutService).create({
              title: args.title,
              icon: args.icon,
              targetKind: args.targetKind as 'app' | 'agent',
              targetId: args.targetId,
              ...(args.order === undefined || args.order === null
                ? {}
                : { order: args.order }),
            }),
          ),
      }),
      deleteAgent: field.field({
        type: 'Boolean',
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const configurations = requireAgentConfigService(agentConfigService)
            await service.delete(args.id)
            await desktopShortcutService?.deleteByTarget('agent', args.id)
            await syncAgentProviders(service, configurations, agentProviderPool)
            return true
          }),
      }),
      deleteAgentConfig: field.field({
        type: 'Boolean',
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentConfigService(agentConfigService)
            await service.delete(args.id)
            return true
          }),
      }),
      deleteDesktopShortcut: field.field({
        type: 'Boolean',
        args: { id: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            await requireDesktopShortcutService(desktopShortcutService).delete(
              args.id,
            )
            return true
          }),
      }),
      restartPlugin: field.field({
        type: pluginState,
        args: { pluginId: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) => supervisor.restart(args.pluginId),
      }),
      startPlugin: field.field({
        type: pluginState,
        args: { pluginId: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) => supervisor.start(args.pluginId),
      }),
      stopPlugin: field.field({
        type: pluginState,
        args: { pluginId: field.arg({ type: 'String', required: true }) },
        resolve: (_parent, args) => supervisor.stop(args.pluginId),
      }),
      updateDesktopShortcut: field.field({
        type: desktopShortcutRef,
        args: {
          id: field.arg({ type: 'String', required: true }),
          title: field.arg({ type: 'String' }),
          icon: field.arg({ type: 'String' }),
          targetKind: field.arg({ type: 'String' }),
          targetId: field.arg({ type: 'String' }),
          order: field.arg({ type: 'Int' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(() =>
            requireDesktopShortcutService(desktopShortcutService).update(
              args.id,
              {
                ...(args.title === undefined || args.title === null
                  ? {}
                  : { title: args.title }),
                ...(args.icon === undefined || args.icon === null
                  ? {}
                  : { icon: args.icon }),
                ...(args.targetKind === undefined || args.targetKind === null
                  ? {}
                  : { targetKind: args.targetKind as 'app' | 'agent' }),
                ...(args.targetId === undefined || args.targetId === null
                  ? {}
                  : { targetId: args.targetId }),
                ...(args.order === undefined || args.order === null
                  ? {}
                  : { order: args.order }),
              },
            ),
          ),
      }),
      updateAgent: field.field({
        type: agentRef,
        args: {
          id: field.arg({ type: 'String', required: true }),
          name: field.arg({ type: 'String' }),
          configId: field.arg({ type: 'String' }),
          settings: field.arg({ type: 'JSON' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentService(agentService)
            const configurations = requireAgentConfigService(agentConfigService)
            const agent = await service.update(args.id, {
              ...(args.name === undefined || args.name === null
                ? {}
                : { name: args.name }),
              ...(args.configId === undefined || args.configId === null
                ? {}
                : { configId: args.configId }),
              ...(args.settings === undefined || args.settings === null
                ? {}
                : { settings: args.settings }),
            })

            await syncAgentProviders(service, configurations, agentProviderPool)
            return buildAgentView(configurations, agent)
          }),
      }),
      updateAgentConfig: field.field({
        type: agentConfigurationRef,
        args: {
          config: field.arg({ type: 'JSON' }),
          configText: field.arg({ type: 'String' }),
          id: field.arg({ type: 'String', required: true }),
          name: field.arg({ type: 'String' }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const service = requireAgentConfigService(agentConfigService)
            const configuration = await service.update(args.id, {
              ...(args.name === undefined || args.name === null
                ? {}
                : { name: args.name }),
              ...(args.config === undefined || args.config === null
                ? {}
                : { config: args.config }),
              ...(args.configText === undefined || args.configText === null
                ? {}
                : { configText: args.configText }),
            })

            return service.view(configuration)
          }),
      }),
      respondAgentRequest: field.field({
        type: agentTaskRef,
        args: {
          clientRequestId: field.arg({ type: 'String', required: true }),
          requestId: field.arg({ type: 'String', required: true }),
          response: field.arg({ type: 'JSON', required: true }),
          taskId: field.arg({ type: 'String', required: true }),
        },
        resolve: (_parent, args) =>
          executeAgentCommand(async () => {
            const runtime = requireAgentRuntime(agentRuntime)
            const task = await runtime.respondToRequest({
              clientRequestId: args.clientRequestId,
              requestId: args.requestId,
              response: parseAgentResponse(args.response),
              taskId: args.taskId,
              actor: localApiActor,
            })

            return publicAgentTask(runtime, task)
          }),
      }),
    }),
  })

  builder.subscriptionType({
    fields: (field) => ({
      agentActivity: field.field({
        type: agentActivityEventRef,
        args: {
          afterSequence: field.arg({ type: 'Int', defaultValue: 0 }),
          agentId: field.arg({ type: 'String' }),
          sessionId: field.arg({ type: 'String' }),
        },
        subscribe: async (_parent, args) => {
          const providerId = await resolveOptionalAgentAddress(
            agentService,
            args.agentId,
          )

          return subscribeToAgentActivity(
            requireAgentActivityBus(agentActivityBus),
            {
              afterSequence: args.afterSequence ?? 0,
              ...(providerId === undefined ? {} : { providerId }),
            },
          )
        },
        resolve: (payload) => payload,
      }),
      agentTaskChanged: field.field({
        type: agentTaskChangeRef,
        args: {
          afterSequence: field.arg({ type: 'Int', defaultValue: 0 }),
          taskId: field.arg({ type: 'String' }),
        },
        subscribe: (_parent, args) =>
          subscribeToAgentTasks(
            requireAgentRuntime(agentRuntime),
            args.taskId ?? undefined,
            args.afterSequence ?? 0,
          ),
        resolve: (payload) => payload,
      }),
      agentTaskEvents: field.field({
        type: agentEventRef,
        args: {
          afterSequence: field.arg({ type: 'Int', defaultValue: 0 }),
          taskId: field.arg({ type: 'String' }),
        },
        subscribe: (_parent, args) =>
          subscribeToAgentEvents(
            requireAgentRuntime(agentRuntime),
            args.taskId ?? undefined,
            args.afterSequence ?? 0,
          ),
        resolve: (payload) => payload,
      }),
      pluginStateChanged: field.field({
        type: pluginState,
        subscribe: () => subscribeToPluginStates(supervisor),
        resolve: (payload) => payload,
      }),
    }),
  })

  return builder.toSchema()
}

const localApiActor = { kind: 'user', id: 'local-graphql' } as const

/** Не даёт работать с ярлыками, если сервис ярлыков не подключён к схеме. */
function requireDesktopShortcutService(
  service: DesktopShortcutService | undefined,
): DesktopShortcutService {
  if (service === undefined) {
    throw new GraphQLError('Сервис ярлыков рабочего стола не подключён')
  }
  return service
}

/** Создаёт представление агента с его конфигурацией. */
async function buildAgentView(
  configService: AgentConfigService,
  agent: Agent,
): Promise<AgentSchemaView> {
  const configuration = await configService.require(agent.configId)
  return {
    agent,
    configurationName: configuration.name,
    configurationFolder: configuration.folder,
  }
}

/** Перерегистрирует провайдеров после изменения состава агентов. */
async function syncAgentProviders(
  service: AgentService,
  configService: AgentConfigService,
  pool: AgentProviderPool | undefined,
): Promise<void> {
  if (pool === undefined) {
    return
  }
  const configurations = await configService.list()
  pool.sync(
    await service.list(),
    configurations,
    await configService.documents(configurations),
  )
}

/** Резолвит адресата мутации агента: без `agentId` — основной агент, заданный должен существовать. */
function resolveMutationProviderId(
  service: AgentService | undefined,
  requestedAgentId: string | null | undefined,
): Promise<string> {
  return resolveAgentAddress(requireAgentService(service), requestedAgentId)
}

/** Резолвит необязательный фильтр `agentId`: не задан — фильтра нет, заданный должен существовать. */
async function resolveOptionalAgentAddress(
  service: AgentService | undefined,
  requestedAgentId: string | null | undefined,
): Promise<string | undefined> {
  if (
    requestedAgentId === undefined ||
    requestedAgentId === null ||
    requestedAgentId.trim().length === 0
  ) {
    return undefined
  }
  return resolveMutationProviderId(service, requestedAgentId)
}

/** Не даёт управлять агентами, если сервис агентов не подключён к схеме. */
function requireAgentService(service: AgentService | undefined): AgentService {
  if (service === undefined) {
    throw new GraphQLError('Сервис агентов не подключён')
  }
  return service
}

/** Не даёт управлять конфигурациями, если сервис конфигураций не подключён к схеме. */
function requireAgentConfigService(
  service: AgentConfigService | undefined,
): AgentConfigService {
  if (service === undefined) {
    throw new GraphQLError('Сервис конфигураций агентов не подключён')
  }
  return service
}

/** Не даёт читать диалоги агента, если пул провайдеров не подключён к схеме. */
function requireAgentProviderPool(
  pool: AgentProviderPool | undefined,
): AgentProviderPool {
  if (pool === undefined) {
    throw new GraphQLError('Пул провайдеров агентов не подключён')
  }
  return pool
}

/**
 * Собирает треды для списка диалогов: одного агента или всех агентов пула,
 * у которых есть менеджер Codex.
 */
async function resolveAgentDialogSources(options: {
  readonly pool: AgentProviderPool
  readonly service: AgentService
  readonly agentId: string | null | undefined
}): Promise<readonly CoreAgentDialogSource[]> {
  if (options.agentId !== undefined && options.agentId !== null) {
    const agent = await options.service.get(options.agentId)
    if (agent === undefined) {
      throw new GraphQLError(`Агент ${options.agentId} не найден`, {
        extensions: { code: 'not_found' },
      })
    }
    const manager = options.pool.managerFor(agent.id)
    if (manager === undefined) {
      throw new GraphQLError(
        `Не удалось получить диалоги агента: провайдер Codex для агента ${agent.id} не настроен`,
        { extensions: { code: 'adapter_error' } },
      )
    }
    return [
      {
        agentId: agent.id,
        threads: await listAgentDialogThreads(manager, agent.id),
      },
    ]
  }

  const entries: readonly AgentProviderManagerEntry[] =
    options.pool.listManagers()

  return Promise.all(
    entries.map(async ({ agentId, manager }) => ({
      agentId,
      threads: await listAgentDialogThreads(manager, agentId),
    })),
  )
}

/** Читает треды агента из Codex; сбой чтения — ошибка GraphQL adapter_error. */
async function listAgentDialogThreads(
  manager: AgentProviderManagerEntry['manager'],
  agentId: string,
): Promise<readonly CoreCodexThreadSummary[]> {
  try {
    return await manager.listThreads()
  } catch (error) {
    throw new GraphQLError(
      `Не удалось получить диалоги агента ${agentId}: ${error instanceof Error ? error.message : String(error)}`,
      { extensions: { code: 'adapter_error' } },
    )
  }
}

/** Ограничивает размер списка диалогов: по умолчанию 50, максимум 200. */
function normalizeAgentDialogsLimit(raw: number | null | undefined): number {
  if (raw === undefined || raw === null) {
    return 50
  }
  return Math.min(Math.max(Math.trunc(raw), 1), 200)
}

/** Смещение страницы диалогов: по умолчанию 0, отрицательное значение считается нулём. */
function normalizeAgentDialogsOffset(raw: number | null | undefined): number {
  if (raw === undefined || raw === null) {
    return 0
  }
  return Math.max(Math.trunc(raw), 0)
}

/** Ограничивает число сообщений истории диалога: по умолчанию 100, максимум 500. */
function normalizeAgentDialogMessagesLimit(
  raw: number | null | undefined,
): number {
  if (raw === undefined || raw === null) {
    return 100
  }
  return Math.min(Math.max(Math.trunc(raw), 1), 500)
}

/** Не даёт запрашивать модели, если каталог провайдеров не подключён к схеме. */
function requireProviderModelService(
  service: ProviderModelService | undefined,
): ProviderModelService {
  if (service === undefined) {
    throw new GraphQLError('Сервис каталога моделей не подключён')
  }
  return service
}

/** Не даёт обратиться к задачам, если runtime не был подключён к схеме. */
function requireAgentRuntime(
  runtime: AgentTaskRuntime | undefined,
): AgentTaskRuntime {
  if (runtime === undefined) {
    throw new GraphQLError('Runtime задач агентов не подключён')
  }
  return runtime
}

/** Не даёт отправить сообщение, если прямой runtime не подключён к схеме. */
function requireAgentMessageRuntime(
  runtime: AgentMessageRuntime | undefined,
): AgentMessageRuntime {
  if (runtime === undefined) {
    throw new GraphQLError('Runtime сообщений агентов не подключён')
  }
  return runtime
}

/** Не даёт подписаться на живой поток без подключённой шины событий. */
function requireAgentActivityBus(
  bus: AgentActivityBus | undefined,
): AgentActivityBus {
  if (bus === undefined) {
    throw new GraphQLError('Шина событий агентов не подключена')
  }
  return bus
}

/** Преобразует ошибку runtime в GraphQL-ошибку с кодом и отдельной диагностикой. */
async function executeAgentCommand<T>(command: () => Promise<T>): Promise<T> {
  try {
    return await command()
  } catch (error) {
    if (error instanceof GraphQLError) {
      throw error
    }
    if (error instanceof Error && 'code' in error) {
      const code = typeof error.code === 'string' ? error.code : 'agent_error'
      throw new GraphQLError(error.message, {
        extensions: {
          code,
          diagnostic:
            'diagnostic' in error && typeof error.diagnostic === 'string'
              ? error.diagnostic
              : undefined,
        },
      })
    }
    throw error
  }
}

/** Преобразует ошибку прямой отправки сообщения в GraphQL-ошибку с кодом. */
async function executeAgentMessage<T>(command: () => Promise<T>): Promise<T> {
  try {
    return await command()
  } catch (error) {
    if (error instanceof GraphQLError) {
      throw error
    }
    throw new GraphQLError(
      error instanceof Error ? error.message : 'Не удалось отправить сообщение',
      { extensions: { code: 'adapter_error' } },
    )
  }
}

/** Возвращает задачу без секретных значений её конфигурации. */
function publicAgentTask(
  runtime: AgentTaskRuntime,
  task: AgentTask,
): AgentTask {
  const provider = runtime.registry.getProvider(task.providerId)
  const secretNames = new Set(
    provider?.configFields
      .filter((field) => field.secret)
      .map((field) => field.name) ?? [],
  )

  if (!Object.keys(task.config).some((name) => secretNames.has(name))) {
    return task
  }
  const config = Object.fromEntries(
    Object.entries(task.config).map(([name, value]) => [
      name,
      secretNames.has(name) ? '[REDACTED]' : value,
    ]),
  )

  return { ...task, config }
}

/** Проверяет JSON-объект конфигурации до записи в задачу. */
function parseAgentConfig(
  value: unknown,
): Readonly<Record<string, AgentJsonValue>> {
  if (value === undefined || value === null) {
    return {}
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new GraphQLError('config задачи должен быть JSON-объектом')
  }
  return value as Readonly<Record<string, AgentJsonValue>>
}

/** Сериализует описание полей провайдера в общий JSON-контракт GraphQL. */
function providerConfigFieldsJson(provider: AgentProvider): AgentJsonValue {
  return provider.configFields.map((field) => ({
    name: field.name,
    label: field.label,
    type: field.type,
    required: field.required,
    secret: field.secret,
    ...(field.options === undefined ? {} : { options: field.options }),
  }))
}

/** Валидирует универсальный ответ на запрос инструмента или подтверждения. */
function parseAgentResponse(value: unknown): AgentRequestResponse {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new GraphQLError('response должен быть JSON-объектом')
  }
  const response = value as Record<string, unknown>
  if (
    response.approved !== undefined &&
    typeof response.approved !== 'boolean'
  ) {
    throw new GraphQLError('response.approved должен быть boolean')
  }
  if (response.reason !== undefined && typeof response.reason !== 'string') {
    throw new GraphQLError('response.reason должен быть строкой')
  }
  return {
    ...(response.approved === undefined ? {} : { approved: response.approved }),
    ...(response.input === undefined
      ? {}
      : { input: response.input as AgentJsonValue }),
    ...(response.reason === undefined ? {} : { reason: response.reason }),
  }
}
