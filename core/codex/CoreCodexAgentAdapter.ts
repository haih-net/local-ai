import type {
  AgentConfigDocument,
  AgentConfigValue,
} from '../agents/agentConfig'
import type {
  AgentAdapter,
  AgentAdapterEvent,
  AgentCapabilities,
  AgentExecutionContext,
  AgentJsonValue,
  AgentTurnHandle,
  AgentTurnInput,
} from '../agents/contracts'
import type {
  CoreCodexApprovalPolicy,
  CoreCodexConfigValue,
  CoreCodexContextWindowSource,
  CoreCodexManager,
  CoreCodexSandboxMode,
  CoreCodexTurnRequest,
} from './CoreCodexManager'

/** Возможности, которые адаптер Codex реализует для каждого управляемого агента. */
export const coreCodexCapabilities: AgentCapabilities = {
  continuation: true,
  cancellation: true,
  toolCalls: true,
  approvals: false,
  userInput: false,
}

/** Ищет менеджер Codex конкретного агента по идентификатору провайдера. */
export type CoreCodexManagerResolver = (
  providerId: string,
) => Pick<CoreCodexManager, 'startTurn'> | undefined

/** Возвращает индивидуальные настройки конкретного агента. */
export type CoreCodexAgentSettingsResolver = (
  providerId: string,
) => AgentConfigDocument | undefined

/** Возвращает актуальное имя конкретного агента. */
export type CoreCodexAgentNameResolver = (
  providerId: string,
) => string | undefined

const APPROVAL_POLICIES: readonly CoreCodexApprovalPolicy[] = [
  'untrusted',
  'on-request',
  'never',
]

const APPROVALS_REVIEWERS: readonly string[] = [
  'user',
  'auto_review',
  'guardian_subagent',
]

const SANDBOX_MODES: readonly CoreCodexSandboxMode[] = [
  'read-only',
  'workspace-write',
  'danger-full-access',
]

const REASONING_SUMMARIES: readonly string[] = [
  'auto',
  'concise',
  'detailed',
  'none',
]

/** Настройки, которые нельзя переопределять в запросе отдельного треда. */
const CONFIG_ONLY_KEYS: readonly string[] = ['model_providers', 'projects']

/** Связывает независимые менеджеры Codex с общим контрактом адаптера. */
export class CoreCodexAgentAdapter implements AgentAdapter {
  readonly id = 'core-codex'
  readonly capabilities: AgentCapabilities = coreCodexCapabilities

  /** Получает менеджер, личные настройки, config.toml и имя агента. */
  constructor(
    private readonly resolveManager: CoreCodexManagerResolver,
    private readonly resolveAgentSettings?: CoreCodexAgentSettingsResolver,
    private readonly resolveAgentProfile?: CoreCodexAgentSettingsResolver,
    private readonly resolveAgentName?: CoreCodexAgentNameResolver,
  ) {}

  /** Запускает процесс Codex и передаёт его потоковые события только через runtime. */
  async execute(
    input: AgentTurnInput,
    context: AgentExecutionContext,
  ): Promise<AgentTurnHandle> {
    const manager = this.resolveManager(input.providerId)
    if (manager === undefined) {
      throw new Error(`Агент ${input.providerId} не настроен`)
    }

    const settings = this.resolveAgentSettings?.(input.providerId) ?? {}
    const profile = this.resolveAgentProfile?.(input.providerId)
    const agentName = this.resolveAgentName?.(input.providerId)
    const run = manager.startTurn(
      buildTurnRequest(input, settings, profile, agentName),
      (event: AgentAdapterEvent) => context.emit(event),
    )

    return {
      completion: run.completion,
      cancel: run.cancel,
      respond: async () => {
        throw new Error('Основной Codex не поддерживает интерактивные запросы')
      },
    }
  }
}

/** Собирает запрос хода из индивидуальных настроек агента и явных переопределений команды. */
export function buildTurnRequest(
  input: AgentTurnInput,
  agentSettings: AgentConfigDocument,
  profileSettings?: AgentConfigDocument,
  agentName?: string,
): CoreCodexTurnRequest {
  const overrides: Record<string, AgentConfigValue> = structuredClone(
    agentSettings,
  ) as Record<string, AgentConfigValue>

  const request: {
    -readonly [K in keyof CoreCodexTurnRequest]: CoreCodexTurnRequest[K]
  } = {
    turnId: input.turnId,
    prompt: input.prompt,
  }

  if (input.sessionId !== undefined) {
    request.sessionId = input.sessionId
  }

  if (input.debugRequests !== undefined) {
    request.debugRequests = input.debugRequests
  }

  const agentId = nonEmptyString(input.providerId)
  if (agentId !== undefined) {
    request.agentId = agentId
  }

  const name = nonEmptyString(agentName)
  if (name !== undefined) {
    request.agentName = name
  }

  const model = nonEmptyString(overrides.model)
  if (model !== undefined) {
    request.model = model
    delete overrides.model
  }

  const modelProvider = nonEmptyString(overrides.model_provider)
  if (modelProvider !== undefined) {
    request.modelProvider = modelProvider
    delete overrides.model_provider
  }

  const reasoningEffort = nonEmptyString(overrides.model_reasoning_effort)
  if (reasoningEffort !== undefined) {
    request.reasoningEffort = reasoningEffort
    delete overrides.model_reasoning_effort
  }

  const reasoningSummary = nonEmptyString(overrides.model_reasoning_summary)
  if (
    reasoningSummary !== undefined &&
    REASONING_SUMMARIES.includes(reasoningSummary)
  ) {
    request.reasoningSummary = reasoningSummary
    delete overrides.model_reasoning_summary
  }

  if (typeof overrides.instructions === 'string') {
    request.baseInstructions = overrides.instructions
    delete overrides.instructions
  }

  if (typeof overrides.developer_instructions === 'string') {
    request.developerInstructions = overrides.developer_instructions
    delete overrides.developer_instructions
  }

  const approvalPolicy = nonEmptyString(overrides.approval_policy)
  if (
    approvalPolicy !== undefined &&
    APPROVAL_POLICIES.includes(approvalPolicy as CoreCodexApprovalPolicy)
  ) {
    request.approvalPolicy = approvalPolicy as CoreCodexApprovalPolicy
    delete overrides.approval_policy
  }

  const approvalsReviewer = nonEmptyString(overrides.approvals_reviewer)
  if (
    approvalsReviewer !== undefined &&
    APPROVALS_REVIEWERS.includes(approvalsReviewer)
  ) {
    request.approvalsReviewer = approvalsReviewer
    delete overrides.approvals_reviewer
  }

  const sandbox = nonEmptyString(overrides.sandbox_mode)
  if (
    sandbox !== undefined &&
    SANDBOX_MODES.includes(sandbox as CoreCodexSandboxMode)
  ) {
    request.sandbox = sandbox as CoreCodexSandboxMode
    delete overrides.sandbox_mode
  }

  const serviceTier = nonEmptyString(overrides.service_tier)
  if (serviceTier !== undefined) {
    request.serviceTier = serviceTier
    delete overrides.service_tier
  }

  for (const key of CONFIG_ONLY_KEYS) {
    delete overrides[key]
  }

  if (Object.keys(overrides).length > 0) {
    request.threadConfig = overrides as Readonly<Record<string, unknown>>
  }

  const explicitModel = stringConfig(input.config, 'model')
  if (explicitModel !== undefined) {
    request.model = explicitModel
  }
  const explicitProvider = stringConfig(input.config, 'modelProvider')
  if (explicitProvider !== undefined) {
    request.modelProvider = explicitProvider
  }
  const explicitEffort = stringConfig(input.config, 'reasoningEffort')
  if (explicitEffort !== undefined) {
    request.reasoningEffort = explicitEffort
  }

  const config = codexConfigOverrides(input.config)
  if (config !== undefined) {
    request.config = config
  }

  const profile = profileSettings ?? agentSettings
  request.contextWindow = resolveContextWindowSource(
    scalarConfigString(request.config?.model) ??
      request.model ??
      nonEmptyString(profile.model),
    scalarConfigString(request.config?.model_provider) ??
      request.modelProvider ??
      nonEmptyString(profile.model_provider),
    agentSettings.model_providers ?? profile.model_providers,
  )

  return request
}

/** Определяет, откуда брать рабочее окно модели выбранного провайдера. */
function resolveContextWindowSource(
  model: string | undefined,
  modelProvider: string | undefined,
  modelProviders: unknown,
): CoreCodexContextWindowSource {
  if (modelProvider === undefined || modelProvider === 'openai') {
    return { kind: 'builtin' }
  }
  const provider = isPlainRecord(modelProviders)
    ? modelProviders[modelProvider]
    : undefined

  const baseUrl = isPlainRecord(provider)
    ? nonEmptyString(provider.base_url)
    : undefined

  if (baseUrl === undefined) {
    return { kind: 'unknown' }
  }
  const envKey = isPlainRecord(provider)
    ? nonEmptyString(provider.env_key)
    : undefined

  return {
    kind: 'external',
    modelProvider,
    baseUrl,
    ...(envKey === undefined ? {} : { envKey }),
    ...(model === undefined ? {} : { model }),
  }
}

/** Читает строковое значение скалярной настройки Codex. */
function scalarConfigString(
  value: CoreCodexConfigValue | undefined,
): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

/** Проверяет, что значение является таблицей конфигурации Codex. */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Читает строковую опцию профиля, игнорируя значения другого JSON-типа. */
function stringConfig(
  config: Readonly<Record<string, AgentJsonValue>>,
  key: string,
): string | undefined {
  const value = config[key]
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

/** Возвращает непустую строку настройки или undefined. */
function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined
}

/** Извлекает скалярные переопределения настроек Codex, игнорируя значения другого типа. */
function codexConfigOverrides(
  config: Readonly<Record<string, AgentJsonValue>>,
): Record<string, CoreCodexConfigValue> | undefined {
  const value = config.codexConfig
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const overrides: Record<string, CoreCodexConfigValue> = {}
  for (const [key, item] of Object.entries(value)) {
    if (
      typeof item === 'string' ||
      typeof item === 'boolean' ||
      (typeof item === 'number' && Number.isFinite(item))
    ) {
      overrides[key] = item
    }
  }
  return Object.keys(overrides).length === 0 ? undefined : overrides
}
