import { Plus } from 'lucide-react'
import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'
import {
  AGENT_CONFIG_LIST_CHANGED_EVENT,
  AGENT_LIST_CHANGED_EVENT,
} from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import { AgentConfigEditor } from '../AgentConfigEditor'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'
import { parseConfigText } from '../AgentConfigEditor/model'
import {
  createAgentConfig,
  deleteAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
  fetchAgentConfigs,
  updateAgentConfig,
} from '../api/agentConfigs'
import type { AgentConfigSchema, AgentConfiguration } from '../api/contracts'
import { describeConfigFolder, GLOBAL_CONFIG_FOLDER } from '../configFolder'
import { describeConfigSummary } from '../configSummary'
import { ConfigsAppListItem } from './ListItem'
import type { ConfigsAppMode } from './interfaces'
import {
  ConfigsAppActionsStyled,
  ConfigsAppBodyStyled,
  ConfigsAppCodeStyled,
  ConfigsAppConfirmBackdropStyled,
  ConfigsAppConfirmStyled,
  ConfigsAppConfirmTextStyled,
  ConfigsAppConfirmTitleStyled,
  ConfigsAppDescriptionStyled,
  ConfigsAppDetailsTitleStyled,
  ConfigsAppErrorStyled,
  ConfigsAppFieldStyled,
  ConfigsAppHeaderStyled,
  ConfigsAppInputStyled,
  ConfigsAppLabelStyled,
  ConfigsAppListItemsStyled,
  ConfigsAppListHeaderStyled,
  ConfigsAppListStyled,
  ConfigsAppListTitleStyled,
  ConfigsAppMainStyled,
  ConfigsAppPropertiesStyled,
  ConfigsAppScopeButtonStyled,
  ConfigsAppScopeStyled,
  ConfigsAppStatusStyled,
  ConfigsAppStyled,
  ConfigsAppTermStyled,
  ConfigsAppTitleStyled,
  ConfigsAppValueStyled,
} from './index.styles'

/** Преобразует конфигурацию из ядра в значение редактора. */
function editorValueFromConfig(
  configuration: AgentConfiguration,
): AgentConfigEditorValue {
  return {
    mode: configuration.issues.length > 0 ? 'raw' : 'form',
    config: configuration.config,
    configText: configuration.configText,
  }
}

/** Управляет переиспользуемыми конфигурациями Codex отдельно от агентов. */
export const ConfigsApp: React.FC<SystemAppComponentProps> = ({ params }) => {
  const [configs, setConfigs] = useState<readonly AgentConfiguration[]>()
  const [schema, setSchema] = useState<AgentConfigSchema>()
  const [activeId, setActiveId] = useState<string | undefined>(params?.configId)
  const [mode, setMode] = useState<ConfigsAppMode>('view')
  const [name, setName] = useState('')
  const [editorValue, setEditorValue] = useState<AgentConfigEditorValue>()
  const [issues, setIssues] = useState<readonly string[]>([])
  const [loadError, setLoadError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [saveError, setSaveError] = useState<string>()
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AgentConfiguration>()
  const [isDeleting, setIsDeleting] = useState(false)
  const [configScope, setConfigScope] = useState<'global' | 'local'>('local')
  const requestRef = useRef(0)

  /** Загружает список конфигураций и схему редактора. */
  const load = useCallback((): void => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    void Promise.all([fetchAgentConfigs(), fetchAgentConfigSchema()])
      .then(([loadedConfigs, loadedSchema]) => {
        if (requestRef.current !== requestId) {
          return
        }
        setConfigs(loadedConfigs)
        setSchema(loadedSchema)
        setLoadError(undefined)
        setActiveId((current) => {
          if (
            current !== undefined &&
            loadedConfigs.some((item) => item.id === current)
          ) {
            return current
          }
          return loadedConfigs[0]?.id
        })
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setLoadError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить конфигурации',
        )
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const handleChanged = (): void => load()
    window.addEventListener(AGENT_CONFIG_LIST_CHANGED_EVENT, handleChanged)
    window.addEventListener(AGENT_LIST_CHANGED_EVENT, handleChanged)
    return () => {
      window.removeEventListener(AGENT_CONFIG_LIST_CHANGED_EVENT, handleChanged)
      window.removeEventListener(AGENT_LIST_CHANGED_EVENT, handleChanged)
    }
  }, [load])

  const activeConfig =
    configs?.find((item) => item.id === activeId) ?? configs?.[0]

  /** Выбирает конфигурацию для просмотра. */
  const handleSelect = useCallback((configId: string): void => {
    setActiveId(configId)
    setMode('view')
    setActionError(undefined)
    setSaveError(undefined)
  }, [])

  /** Открывает форму создания конфигурации с рабочим шаблоном. */
  const handleStartCreate = useCallback((): void => {
    setMode('create')
    setConfigScope('local')
    setActionError(undefined)
    setSaveError(undefined)
    void fetchAgentConfigDraft()
      .then((draft) => {
        setEditorValue({
          mode: draft.issues.length > 0 ? 'raw' : 'form',
          config: draft.config,
          configText: draft.configText,
        })
        setIssues(draft.issues)
        setName(
          (configs?.length ?? 0) === 0
            ? 'Основная конфигурация'
            : 'Новая конфигурация',
        )
      })
      .catch((reason: unknown) => {
        setSaveError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить шаблон конфигурации',
        )
      })
  }, [configs?.length])

  /** Переключает расположение новой конфигурации и подставляет её шаблон. */
  const handleConfigScope = useCallback(
    (scope: 'global' | 'local'): void => {
      setConfigScope(scope)
      setSaveError(undefined)
      if (mode !== 'create') {
        return
      }
      void fetchAgentConfigDraft(
        scope === 'global' ? GLOBAL_CONFIG_FOLDER : undefined,
      )
        .then((draft) => {
          setEditorValue({
            mode: draft.issues.length > 0 ? 'raw' : 'form',
            config: draft.config,
            configText: draft.configText,
          })
          setIssues(draft.issues)
        })
        .catch((reason: unknown) => {
          setSaveError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось загрузить шаблон конфигурации',
          )
        })
    },
    [mode],
  )

  /** Выбирает глобальное расположение создаваемой конфигурации. */
  const handleConfigScopeGlobal = useCallback((): void => {
    handleConfigScope('global')
  }, [handleConfigScope])

  /** Выбирает локальное расположение создаваемой конфигурации. */
  const handleConfigScopeLocal = useCallback((): void => {
    handleConfigScope('local')
  }, [handleConfigScope])

  /** Открывает редактор выбранной конфигурации. */
  const handleStartEdit = useCallback((): void => {
    if (activeConfig === undefined) {
      return
    }
    setMode('edit')
    setName(activeConfig.name)
    setEditorValue(editorValueFromConfig(activeConfig))
    setIssues(activeConfig.issues)
    setActionError(undefined)
    setSaveError(undefined)
  }, [activeConfig])

  /** Закрывает редактор без сохранения. */
  const handleCancelEdit = useCallback((): void => {
    setMode('view')
    setSaveError(undefined)
  }, [])

  /** Обновляет название конфигурации в форме. */
  const handleNameChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setName(event.target.value)
      setSaveError(undefined)
    },
    [],
  )

  /** Применяет изменения формы редактора. */
  const handleEditorChange = useCallback(
    (value: AgentConfigEditorValue): void => {
      setEditorValue(value)
      setSaveError(undefined)
    },
    [],
  )

  /** Сохраняет новую или существующую конфигурацию. */
  const handleSave = useCallback((): void => {
    const trimmedName = name.trim()
    if (trimmedName.length === 0) {
      setSaveError('Укажите название конфигурации')
      return
    }
    if (editorValue === undefined) {
      return
    }
    if (
      mode === 'create' &&
      configScope === 'global' &&
      (configs ?? []).some(
        (configuration) => configuration.folder === GLOBAL_CONFIG_FOLDER,
      )
    ) {
      setSaveError('Глобальная конфигурация .codex уже существует')
      return
    }
    if (editorValue.mode === 'raw') {
      const parsed = parseConfigText(editorValue.configText)
      if (parsed.error !== undefined) {
        setSaveError(parsed.error)
        return
      }
    }

    setIsSaving(true)
    setSaveError(undefined)
    const configPart =
      editorValue.mode === 'raw'
        ? { configText: editorValue.configText }
        : { config: editorValue.config }

    const operation =
      mode === 'edit' && activeConfig !== undefined
        ? updateAgentConfig(activeConfig.id, {
            name: trimmedName,
            ...configPart,
          })
        : createAgentConfig({
            name: trimmedName,
            folder: configScope === 'global' ? GLOBAL_CONFIG_FOLDER : null,
            ...configPart,
          })

    void operation
      .then((saved) => {
        setConfigs((current) => {
          const list = current ?? []
          return mode === 'edit'
            ? list.map((item) => (item.id === saved.id ? saved : item))
            : [...list, saved]
        })
        setActiveId(saved.id)
        setMode('view')
        setActionError(undefined)
      })
      .catch((reason: unknown) => {
        setSaveError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось сохранить конфигурацию',
        )
      })
      .finally(() => setIsSaving(false))
  }, [activeConfig, configScope, configs, editorValue, mode, name])

  /** Открывает подтверждение удаления выбранной конфигурации. */
  const handleRequestDelete = useCallback((): void => {
    if (activeConfig !== undefined) {
      setDeleteTarget(activeConfig)
    }
  }, [activeConfig])

  /** Закрывает подтверждение удаления без изменений. */
  const handleCancelDelete = useCallback((): void => {
    setDeleteTarget(undefined)
  }, [])

  /** Удаляет неиспользуемую конфигурацию. */
  const handleConfirmDelete = useCallback((): void => {
    if (deleteTarget === undefined) {
      return
    }
    setIsDeleting(true)
    setActionError(undefined)
    void deleteAgentConfig(deleteTarget.id)
      .then(() => {
        setConfigs((current) =>
          (current ?? []).filter((item) => item.id !== deleteTarget.id),
        )
        setActiveId(undefined)
        setDeleteTarget(undefined)
      })
      .catch((reason: unknown) => {
        setDeleteTarget(undefined)
        setActionError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось удалить конфигурацию',
        )
      })
      .finally(() => setIsDeleting(false))
  }, [deleteTarget])

  if (configs === undefined || schema === undefined) {
    return (
      <ConfigsAppStyled>
        <ConfigsAppHeaderStyled>
          <ConfigsAppTitleStyled>Конфигурации агентов</ConfigsAppTitleStyled>
          <ConfigsAppDescriptionStyled>
            Переиспользуемые настройки Codex: провайдеры, модели и параметры
            запуска.
          </ConfigsAppDescriptionStyled>
        </ConfigsAppHeaderStyled>
        {loadError === undefined ? (
          <ConfigsAppStatusStyled role="status">
            Загрузка конфигураций…
          </ConfigsAppStatusStyled>
        ) : (
          <>
            <ConfigsAppErrorStyled role="alert">
              {loadError}
            </ConfigsAppErrorStyled>
            <Button onPress={load}>Повторить</Button>
          </>
        )}
      </ConfigsAppStyled>
    )
  }

  return (
    <ConfigsAppStyled>
      <ConfigsAppHeaderStyled>
        <ConfigsAppTitleStyled>Конфигурации агентов</ConfigsAppTitleStyled>
        <ConfigsAppDescriptionStyled>
          Одна конфигурация Codex может использоваться несколькими агентами.
          Провайдеры и модели меняются здесь и не привязаны к агенту.
        </ConfigsAppDescriptionStyled>
      </ConfigsAppHeaderStyled>
      {loadError === undefined ? null : (
        <ConfigsAppErrorStyled role="alert">{loadError}</ConfigsAppErrorStyled>
      )}
      <ConfigsAppBodyStyled>
        <ConfigsAppListStyled>
          <ConfigsAppListHeaderStyled>
            <ConfigsAppListTitleStyled>
              {`Конфигурации · ${String(configs.length)}`}
            </ConfigsAppListTitleStyled>
            <Button
              icon={<Plus aria-hidden="true" />}
              onPress={handleStartCreate}
              size="small"
              variant="primary"
            >
              Создать
            </Button>
          </ConfigsAppListHeaderStyled>
          {configs.length === 0 ? (
            <ConfigsAppStatusStyled>
              Конфигураций пока нет. Создайте первую с готовым шаблоном
              Polza.ai.
            </ConfigsAppStatusStyled>
          ) : (
            <ConfigsAppListItemsStyled>
              {configs.map((configuration) => (
                <ConfigsAppListItem
                  active={configuration.id === activeConfig?.id}
                  id={configuration.id}
                  key={configuration.id}
                  name={configuration.name}
                  onSelect={handleSelect}
                  summary={describeConfigSummary(configuration.config)}
                />
              ))}
            </ConfigsAppListItemsStyled>
          )}
        </ConfigsAppListStyled>
        <ConfigsAppMainStyled>
          {actionError === undefined ? null : (
            <ConfigsAppErrorStyled role="alert">
              {actionError}
            </ConfigsAppErrorStyled>
          )}
          {mode === 'view' && activeConfig !== undefined ? (
            <>
              <ConfigsAppDetailsTitleStyled>
                {activeConfig.name}
              </ConfigsAppDetailsTitleStyled>
              <ConfigsAppActionsStyled>
                <Button
                  onPress={handleStartEdit}
                  size="small"
                  variant="primary"
                >
                  Изменить
                </Button>
                <Button
                  onPress={handleRequestDelete}
                  size="small"
                  variant="danger"
                >
                  Удалить
                </Button>
              </ConfigsAppActionsStyled>
              <ConfigsAppPropertiesStyled>
                <ConfigsAppTermStyled>Расположение</ConfigsAppTermStyled>
                <ConfigsAppValueStyled>
                  {describeConfigFolder(activeConfig.folder)}
                </ConfigsAppValueStyled>
                <ConfigsAppTermStyled>Провайдер и модель</ConfigsAppTermStyled>
                <ConfigsAppValueStyled>
                  {describeConfigSummary(activeConfig.config)}
                </ConfigsAppValueStyled>
                <ConfigsAppTermStyled>Файл</ConfigsAppTermStyled>
                <ConfigsAppValueStyled>
                  {activeConfig.filePath}
                </ConfigsAppValueStyled>
              </ConfigsAppPropertiesStyled>
              {activeConfig.issues.length > 0 ? (
                <ConfigsAppErrorStyled role="alert">
                  {activeConfig.issues.join('; ')}
                </ConfigsAppErrorStyled>
              ) : null}
              <ConfigsAppCodeStyled>
                {activeConfig.configText}
              </ConfigsAppCodeStyled>
            </>
          ) : null}

          {(mode === 'create' || mode === 'edit') &&
          editorValue !== undefined ? (
            <>
              <ConfigsAppDetailsTitleStyled>
                {mode === 'edit'
                  ? 'Редактирование конфигурации'
                  : 'Новая конфигурация'}
              </ConfigsAppDetailsTitleStyled>
              <ConfigsAppFieldStyled>
                <ConfigsAppLabelStyled htmlFor="configs-app-name">
                  Название конфигурации
                </ConfigsAppLabelStyled>
                <ConfigsAppInputStyled
                  disabled={isSaving}
                  id="configs-app-name"
                  onChange={handleNameChange}
                  value={name}
                />
              </ConfigsAppFieldStyled>
              {mode === 'create' ? (
                <ConfigsAppFieldStyled>
                  <ConfigsAppLabelStyled>
                    Расположение конфигурации
                  </ConfigsAppLabelStyled>
                  <ConfigsAppScopeStyled
                    aria-label="Расположение конфигурации"
                    role="group"
                  >
                    <ConfigsAppScopeButtonStyled
                      aria-pressed={configScope === 'global'}
                      onClick={handleConfigScopeGlobal}
                      type="button"
                    >
                      Глобально
                    </ConfigsAppScopeButtonStyled>
                    <ConfigsAppScopeButtonStyled
                      aria-pressed={configScope === 'local'}
                      onClick={handleConfigScopeLocal}
                      type="button"
                    >
                      Локально
                    </ConfigsAppScopeButtonStyled>
                  </ConfigsAppScopeStyled>
                </ConfigsAppFieldStyled>
              ) : null}
              <AgentConfigEditor
                disabled={isSaving}
                issues={issues}
                onChange={handleEditorChange}
                schema={schema}
                value={editorValue}
              />
              {saveError === undefined ? null : (
                <ConfigsAppErrorStyled role="alert">
                  {saveError}
                </ConfigsAppErrorStyled>
              )}
              <ConfigsAppActionsStyled>
                <Button
                  isDisabled={isSaving}
                  onPress={handleSave}
                  variant="primary"
                >
                  {mode === 'edit' ? 'Сохранить' : 'Создать конфигурацию'}
                </Button>
                <Button
                  isDisabled={isSaving}
                  onPress={handleCancelEdit}
                  variant="ghost"
                >
                  Отмена
                </Button>
              </ConfigsAppActionsStyled>
            </>
          ) : null}

          {mode === 'view' && activeConfig === undefined ? (
            <ConfigsAppStatusStyled>
              Выберите конфигурацию или создайте новую.
            </ConfigsAppStatusStyled>
          ) : null}
        </ConfigsAppMainStyled>
      </ConfigsAppBodyStyled>

      {deleteTarget === undefined ? null : (
        <ConfigsAppConfirmBackdropStyled>
          <ConfigsAppConfirmStyled
            aria-label="Удалить конфигурацию?"
            aria-modal="true"
            role="dialog"
          >
            <ConfigsAppConfirmTitleStyled>
              Удалить конфигурацию «{deleteTarget.name}»?
            </ConfigsAppConfirmTitleStyled>
            <ConfigsAppConfirmTextStyled>
              Удалить можно только конфигурацию, которую не использует ни один
              агент. Действие необратимо.
            </ConfigsAppConfirmTextStyled>
            <ConfigsAppActionsStyled>
              <Button
                isDisabled={isDeleting}
                onPress={handleCancelDelete}
                variant="ghost"
              >
                Отмена
              </Button>
              <Button
                isDisabled={isDeleting}
                onPress={handleConfirmDelete}
                variant="danger"
              >
                Удалить
              </Button>
            </ConfigsAppActionsStyled>
          </ConfigsAppConfirmStyled>
        </ConfigsAppConfirmBackdropStyled>
      )}
    </ConfigsAppStyled>
  )
}
