import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'
import {
  fetchAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
} from '../api/agentConfigs'
import { AgentConfigForm } from '../AgentConfigForm'
import type { AgentConfigFormMode } from '../AgentConfigForm/interfaces'
import { pruneConfigDocument } from '../AgentConfigForm/model'
import type { AgentConfigEditorValue } from '../AgentConfigEditor/interfaces'
import { GLOBAL_CONFIG_FOLDER } from '../configFolder'
import type { AgentQuickSettingsProps } from './interfaces'
import {
  AgentQuickSettingsErrorStyled,
  AgentQuickSettingsStatusStyled,
} from './index.styles'

const EMPTY_SETTINGS: AgentConfigDocument = {}

/**
 * Загружает схему и наследуемые значения и показывает настройки агента
 * компактной формой «Контекст и инструменты» с возможностью раскрыть полную.
 * Изменения не сохраняются автоматически: документ уходит в `onSubmit`
 * только по кнопке «Сохранить», а `onChange` тихо сообщает изменения.
 */
export const AgentQuickSettings: React.FC<AgentQuickSettingsProps> = ({
  configId,
  folder,
  settings = EMPTY_SETTINGS,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  disabled = false,
  isModeSwitchable = false,
}) => {
  const [schema, setSchema] = useState<AgentConfigSchema>()
  const [loadedDefaults, setLoadedDefaults] = useState<AgentConfigDocument>()
  const [loadError, setLoadError] = useState<string>()
  const [requestVersion, setRequestVersion] = useState(0)
  const [mode, setMode] = useState<AgentConfigFormMode>('compact')

  /** Загружает схему настроек и значения, которые агент наследует. */
  useEffect(() => {
    let cancelled = false
    setLoadError(undefined)

    const schemaRequest = fetchAgentConfigSchema()
    const defaultsRequest =
      configId === undefined
        ? fetchAgentConfigDraft(folder ?? GLOBAL_CONFIG_FOLDER).then(
            (draft) => draft.config,
          )
        : fetchAgentConfig(configId).then(
            (configuration) => configuration?.config ?? {},
          )

    void Promise.all([schemaRequest, defaultsRequest])
      .then(([loadedSchema, loadedConfiguration]) => {
        if (cancelled) {
          return
        }
        setSchema(loadedSchema)
        setLoadedDefaults(loadedConfiguration)
      })
      .catch((reason: unknown) => {
        if (cancelled) {
          return
        }
        setLoadError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить настройки агента',
        )
      })

    return () => {
      cancelled = true
    }
  }, [configId, folder, requestVersion])

  /** Возвращает компактный вид при смене конфигурации. */
  useEffect(() => {
    setMode('compact')
  }, [configId])

  /** Повторяет загрузку схемы и значений простой формы. */
  const handleRetry = useCallback((): void => {
    setRequestVersion((current) => current + 1)
  }, [])

  /** Тихо передаёт изменённый документ настроек наружу. */
  const handleFormChange = useCallback(
    (next: AgentConfigEditorValue): void => {
      onChange?.(pruneConfigDocument(next.config))
    },
    [onChange],
  )

  /** Передаёт проверенный документ настроек в обработчик сохранения. */
  const handleFormSubmit = useCallback(
    (next: AgentConfigEditorValue): void => {
      onSubmit?.(pruneConfigDocument(next.config))
    },
    [onSubmit],
  )

  const initialValue = useMemo<AgentConfigEditorValue>(
    () => ({
      mode: 'form',
      config: settings,
      configText: '',
    }),
    [settings],
  )

  if (loadError !== undefined) {
    return (
      <>
        <AgentQuickSettingsErrorStyled role="alert">
          {loadError}
        </AgentQuickSettingsErrorStyled>
        <Button onPress={handleRetry}>Повторить</Button>
      </>
    )
  }

  if (schema === undefined || loadedDefaults === undefined) {
    return (
      <AgentQuickSettingsStatusStyled role="status">
        Загрузка настроек…
      </AgentQuickSettingsStatusStyled>
    )
  }

  return (
    <AgentConfigForm
      allowProviderCreate={false}
      defaults={loadedDefaults}
      disabled={disabled}
      mode={mode}
      onChange={onChange === undefined ? undefined : handleFormChange}
      onModeChange={isModeSwitchable ? setMode : undefined}
      onSubmit={onSubmit === undefined ? undefined : handleFormSubmit}
      onCancel={onCancel}
      schema={schema}
      submitLabel={submitLabel}
      value={initialValue}
    />
  )
}
