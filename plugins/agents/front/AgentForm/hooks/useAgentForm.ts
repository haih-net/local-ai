import type { ChangeEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { GLOBAL_CONFIG_FOLDER } from '../../configFolder'
import { createAgent, updateAgent } from '../../api/agents'
import {
  createAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  fetchAgentSettingsSchema,
} from '../../api/agentConfigs'
import type {
  AgentConfigDocument,
  AgentConfigDraft,
  AgentConfigSchema,
  AgentConfiguration,
  AgentSummary,
} from '../../api/contracts'
import type { AgentConfigEditorValue } from '../../AgentConfigEditor/interfaces'
import type { AgentConfigFormMode } from '../../AgentConfigForm/interfaces'
import { parseConfigText } from '../../AgentConfigEditor/model'
import type { AgentFormMode, AgentFormScope } from '../interfaces'

/** Параметры контроллера формы агента. */
interface UseAgentFormOptions {
  readonly mode: AgentFormMode
  readonly agent?: AgentSummary
  readonly defaultName?: string
  readonly defaultConfigScope?: AgentFormScope
  readonly onSaved: (agent: AgentSummary) => void
}

/** Состояние и действия формы агента: загрузка, конфигурация, сохранение. */
export interface AgentFormController {
  readonly isLoading: boolean
  readonly loadError?: string
  readonly reload: () => void
  readonly schema?: AgentConfigSchema
  readonly configs: readonly AgentConfiguration[]
  readonly selectedConfigId?: string
  readonly selectedConfig?: AgentConfiguration
  readonly isCreatingConfig: boolean
  readonly name: string
  readonly configScope: AgentFormScope
  readonly nameError?: string
  readonly configFolderError?: string
  readonly configName: string
  readonly configError?: string
  readonly agentError?: string
  readonly isSavingConfig: boolean
  readonly isSavingAgent: boolean
  readonly editorValue?: AgentConfigEditorValue
  readonly configIssues: readonly string[]
  readonly setEditorValue: (value: AgentConfigEditorValue) => void
  readonly createConfiguration: (value: AgentConfigEditorValue) => void
  readonly configFormMode: AgentConfigFormMode
  readonly onConfigFormModeChange: (mode: AgentConfigFormMode) => void
  readonly settingsSchema?: AgentConfigSchema
  readonly settingsEditorValue: AgentConfigEditorValue
  readonly setSettingsEditorValue: (value: AgentConfigEditorValue) => void
  readonly saveAgent: (value: AgentConfigEditorValue) => void
  readonly settingsFormMode: AgentConfigFormMode
  readonly onSettingsFormModeChange: (mode: AgentConfigFormMode) => void
  readonly handleNameChange: (event: ChangeEvent<HTMLInputElement>) => void
  readonly handleConfigScopeGlobal: () => void
  readonly handleConfigScopeLocal: () => void
  readonly handleSelectConfig: (configId: string) => void
  readonly handleStartCreateConfig: () => void
  readonly handleCancelCreateConfig: () => void
  readonly handleConfigNameChange: (
    event: ChangeEvent<HTMLInputElement>,
  ) => void
}

/** Преобразует предзаполнение config.toml в значение редактора. */
function editorValueFromDraft(draft: AgentConfigDraft): AgentConfigEditorValue {
  return {
    mode: draft.issues.length > 0 ? 'raw' : 'form',
    config: draft.config,
    configText: draft.configText,
  }
}

/** Создаёт начальное значение редактора индивидуальных настроек агента. */
function settingsEditorValueFromDocument(
  settings: AgentConfigDocument,
): AgentConfigEditorValue {
  return { mode: 'form', config: settings, configText: '' }
}

/** Проверяет и нормализует имя агента. */
function validateAgentName(rawName: string): string | undefined {
  const name = rawName.trim()
  if (name.length === 0) {
    return 'Укажите имя агента'
  }
  if (name.length > 200) {
    return 'Имя агента не должно превышать 200 символов'
  }
  return undefined
}

/** Управляет загрузкой, конфигурацией и сохранением агента в одной форме. */
export function useAgentForm({
  mode,
  agent,
  defaultName,
  defaultConfigScope = 'local',
  onSaved,
}: UseAgentFormOptions): AgentFormController {
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>()
  const [schema, setSchema] = useState<AgentConfigSchema>()
  const [settingsSchema, setSettingsSchema] = useState<AgentConfigSchema>()
  const [configs, setConfigs] = useState<readonly AgentConfiguration[]>([])
  const [defaultDraft, setDefaultDraft] = useState<AgentConfigDraft>()
  const [globalDraft, setGlobalDraft] = useState<AgentConfigDraft>()
  const [name, setName] = useState(agent?.name ?? defaultName ?? '')
  const [configScope, setConfigScope] =
    useState<AgentFormScope>(defaultConfigScope)

  const [selectedConfigId, setSelectedConfigId] = useState<string | undefined>(
    agent?.configId,
  )

  const [isCreatingConfig, setIsCreatingConfig] = useState(false)
  const [configName, setConfigName] = useState('Основная конфигурация')
  const editorValueRef = useRef<AgentConfigEditorValue | undefined>(undefined)
  const [settingsInitialValue] = useState<AgentConfigEditorValue>(() =>
    settingsEditorValueFromDocument(agent?.settings ?? {}),
  )

  const settingsEditorValueRef =
    useRef<AgentConfigEditorValue>(settingsInitialValue)

  const [configFormMode, setConfigFormMode] =
    useState<AgentConfigFormMode>('compact')

  const [settingsFormMode, setSettingsFormMode] =
    useState<AgentConfigFormMode>('compact')

  const [configIssues, setConfigIssues] = useState<readonly string[]>([])
  const [configError, setConfigError] = useState<string>()
  const [agentError, setAgentError] = useState<string>()
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [isSavingAgent, setIsSavingAgent] = useState(false)
  const [showValidation, setShowValidation] = useState(false)

  /** Возвращает предзаполнение редактора для выбранного расположения конфигурации. */
  const draftForScope = useCallback(
    (scope: AgentFormScope): AgentConfigDraft | undefined =>
      scope === 'global' ? globalDraft : defaultDraft,
    [defaultDraft, globalDraft],
  )

  /** Загружает конфигурации, схемы и шаблоны config.toml. */
  const load = useCallback((): void => {
    setIsLoading(true)
    setLoadError(undefined)

    void Promise.all([
      fetchAgentConfigs(),
      fetchAgentConfigSchema(),
      fetchAgentConfigDraft(),
      fetchAgentConfigDraft(GLOBAL_CONFIG_FOLDER),
      fetchAgentSettingsSchema(),
    ])
      .then(
        ([
          loadedConfigs,
          loadedSchema,
          loadedDefaultDraft,
          loadedGlobalDraft,
          loadedSettingsSchema,
        ]) => {
          setConfigs(loadedConfigs)
          setSchema(loadedSchema)
          setDefaultDraft(loadedDefaultDraft)
          setGlobalDraft(loadedGlobalDraft)
          setSettingsSchema(loadedSettingsSchema)
          const draft =
            defaultConfigScope === 'global'
              ? loadedGlobalDraft
              : loadedDefaultDraft

          editorValueRef.current = editorValueFromDraft(draft)
          setConfigIssues(draft.issues)
          setSelectedConfigId(agent?.configId ?? loadedConfigs[0]?.id)
          const needsConfig = agent === undefined && loadedConfigs.length === 0
          setIsCreatingConfig(needsConfig)
          setConfigName(
            loadedConfigs.length === 0
              ? 'Основная конфигурация'
              : `Конфигурация ${agent?.name ?? defaultName ?? ''}`.trim(),
          )
        },
      )
      .catch((reason: unknown) => {
        setLoadError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить данные агента',
        )
      })
      .finally(() => setIsLoading(false))
  }, [agent, defaultConfigScope, defaultName])

  useEffect(() => {
    load()
  }, [load])

  const trimmedName = name.trim()
  const nameError = validateAgentName(name)
  const globalConfigExists = configs.some(
    (configuration) => configuration.folder === GLOBAL_CONFIG_FOLDER,
  )

  const configFolderError =
    isCreatingConfig && configScope === 'global' && globalConfigExists
      ? 'Глобальная конфигурация .codex уже существует'
      : undefined

  const selectedConfig = useMemo(
    () =>
      configs.find((configuration) => configuration.id === selectedConfigId),
    [configs, selectedConfigId],
  )

  /** Обновляет имя агента. */
  const handleNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setName(event.target.value)
      setAgentError(undefined)
    },
    [],
  )

  /** Переключает создаваемую конфигурацию на глобальную. */
  const handleConfigScopeGlobal = useCallback((): void => {
    setConfigScope('global')
    setConfigError(undefined)
    const draft = draftForScope('global')
    if (isCreatingConfig && draft !== undefined) {
      editorValueRef.current = editorValueFromDraft(draft)
      setConfigIssues(draft.issues)
    }
  }, [draftForScope, isCreatingConfig])

  /** Переключает создаваемую конфигурацию на локальную. */
  const handleConfigScopeLocal = useCallback((): void => {
    setConfigScope('local')
    setConfigError(undefined)
    const draft = draftForScope('local')
    if (isCreatingConfig && draft !== undefined) {
      editorValueRef.current = editorValueFromDraft(draft)
      setConfigIssues(draft.issues)
    }
  }, [draftForScope, isCreatingConfig])

  /** Выбирает существующую конфигурацию и закрывает форму новой. */
  const handleSelectConfig = useCallback((configId: string): void => {
    setSelectedConfigId(configId)
    setIsCreatingConfig(false)
    setConfigError(undefined)
  }, [])

  /** Открывает форму создания новой конфигурации. */
  const handleStartCreateConfig = useCallback((): void => {
    setIsCreatingConfig(true)
    setConfigName(
      configs.length === 0 ? 'Основная конфигурация' : 'Новая конфигурация',
    )
    const draft = draftForScope(configScope) ?? defaultDraft
    if (draft !== undefined) {
      editorValueRef.current = editorValueFromDraft(draft)
      setConfigIssues(draft.issues)
    }
    setConfigError(undefined)
  }, [configScope, configs.length, defaultDraft, draftForScope])

  /** Возвращает выбор существующей конфигурации без создания новой. */
  const handleCancelCreateConfig = useCallback((): void => {
    if (configs.length > 0) {
      setIsCreatingConfig(false)
    }
    setConfigError(undefined)
  }, [configs.length])

  /** Обновляет название новой конфигурации. */
  const handleConfigNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setConfigName(event.target.value)
      setConfigError(undefined)
    },
    [],
  )

  const configErrorRef = useRef<string | undefined>(undefined)
  const agentErrorRef = useRef<string | undefined>(undefined)

  configErrorRef.current = configError
  agentErrorRef.current = agentError

  /** Тихо запоминает изменения редактора новой конфигурации. */
  const setEditorValue = useCallback((value: AgentConfigEditorValue): void => {
    editorValueRef.current = value
    if (configErrorRef.current !== undefined) {
      configErrorRef.current = undefined
      setConfigError(undefined)
    }
  }, [])

  /** Переключает форму создаваемой конфигурации между компактным и полным видом. */
  const onConfigFormModeChange = useCallback(
    (next: AgentConfigFormMode): void => {
      setConfigFormMode(next)
    },
    [],
  )

  /** Тихо запоминает изменения редактора индивидуальных настроек агента. */
  const setSettingsEditorValue = useCallback(
    (value: AgentConfigEditorValue): void => {
      settingsEditorValueRef.current = value
      if (agentErrorRef.current !== undefined) {
        agentErrorRef.current = undefined
        setAgentError(undefined)
      }
    },
    [],
  )

  /** Переключает форму индивидуальных настроек между компактным и полным видом. */
  const onSettingsFormModeChange = useCallback(
    (next: AgentConfigFormMode): void => {
      setSettingsFormMode(next)
    },
    [],
  )

  /** Создаёт новую конфигурацию и выбирает её для агента. */
  const createConfiguration = useCallback(
    (value: AgentConfigEditorValue): void => {
      editorValueRef.current = value
      const trimmedConfigName = configName.trim()
      if (trimmedConfigName.length === 0) {
        setConfigError('Укажите название конфигурации')
        return
      }
      if (configFolderError !== undefined) {
        setConfigError(configFolderError)
        return
      }
      if (value.mode === 'raw') {
        const parsed = parseConfigText(value.configText)
        if (parsed.error !== undefined) {
          setConfigError(parsed.error)
          return
        }
      }

      setIsSavingConfig(true)
      setConfigError(undefined)
      void createAgentConfig({
        name: trimmedConfigName,
        folder: configScope === 'global' ? GLOBAL_CONFIG_FOLDER : null,
        ...(value.mode === 'raw'
          ? { configText: value.configText }
          : { config: value.config }),
      })
        .then((configuration) => {
          setConfigs((current) => [...current, configuration])
          setSelectedConfigId(configuration.id)
          setIsCreatingConfig(false)
        })
        .catch((reason: unknown) => {
          setConfigError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось создать конфигурацию',
          )
        })
        .finally(() => setIsSavingConfig(false))
    },
    [configFolderError, configName, configScope],
  )

  /** Сохраняет агента с выбранной конфигурацией и индивидуальными настройками. */
  const saveAgent = useCallback(
    (value: AgentConfigEditorValue): void => {
      settingsEditorValueRef.current = value
      if (nameError !== undefined) {
        setShowValidation(true)
        return
      }
      if (isCreatingConfig) {
        setAgentError('Сначала создайте конфигурацию')
        return
      }
      if (selectedConfigId === undefined) {
        setAgentError('Выберите конфигурацию агента')
        return
      }

      let settings: AgentConfigDocument
      if (value.mode === 'raw') {
        const parsed = parseConfigText(value.configText)
        if (parsed.config === undefined) {
          setAgentError(
            parsed.error ?? 'Не удалось разобрать индивидуальные настройки',
          )
          return
        }
        settings = parsed.config
      } else {
        settings = value.config
      }

      setIsSavingAgent(true)
      setAgentError(undefined)
      const operation =
        mode === 'edit' && agent !== undefined
          ? updateAgent(agent.id, {
              name: trimmedName,
              configId: selectedConfigId,
              settings,
            })
          : createAgent({
              name: trimmedName,
              configId: selectedConfigId,
              settings,
            })

      void operation
        .then((saved) => onSaved(saved))
        .catch((reason: unknown) => {
          setAgentError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось сохранить агента',
          )
        })
        .finally(() => setIsSavingAgent(false))
    },
    [
      agent,
      isCreatingConfig,
      mode,
      nameError,
      onSaved,
      selectedConfigId,
      trimmedName,
    ],
  )

  return {
    isLoading,
    ...(loadError === undefined ? {} : { loadError }),
    reload: load,
    ...(schema === undefined ? {} : { schema }),
    ...(settingsSchema === undefined ? {} : { settingsSchema }),
    configs,
    ...(selectedConfigId === undefined ? {} : { selectedConfigId }),
    ...(selectedConfig === undefined ? {} : { selectedConfig }),
    isCreatingConfig,
    name,
    configScope,
    ...(showValidation && nameError !== undefined ? { nameError } : {}),
    ...(configFolderError === undefined ? {} : { configFolderError }),
    configName,
    ...(configError === undefined ? {} : { configError }),
    ...(agentError === undefined ? {} : { agentError }),
    isSavingConfig,
    isSavingAgent,
    ...(editorValueRef.current === undefined
      ? {}
      : { editorValue: editorValueRef.current }),
    configIssues,
    setEditorValue,
    createConfiguration,
    configFormMode,
    onConfigFormModeChange,
    settingsEditorValue: settingsInitialValue,
    setSettingsEditorValue,
    saveAgent,
    settingsFormMode,
    onSettingsFormModeChange,
    handleNameChange,
    handleConfigScopeGlobal,
    handleConfigScopeLocal,
    handleSelectConfig,
    handleStartCreateConfig,
    handleCancelCreateConfig,
    handleConfigNameChange,
  }
}
