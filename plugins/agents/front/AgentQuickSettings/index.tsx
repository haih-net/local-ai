import type React from 'react'
import { useCallback, useEffect, useState } from 'react'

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

/**
 * Загружает схему и наследуемые значения и показывает настройки агента
 * компактной формой «Контекст и инструменты» с возможностью раскрыть полную.
 */
export const AgentQuickSettings: React.FC<AgentQuickSettingsProps> = ({
  configId,
  folder,
  settings,
  onChange,
  disabled = false,
  isModeSwitchable = false,
}) => {
  const [schema, setSchema] = useState<AgentConfigSchema>()
  const [loadedDefaults, setLoadedDefaults] = useState<AgentConfigDocument>()
  const [loadError, setLoadError] = useState<string>()
  const [requestVersion, setRequestVersion] = useState(0)
  const [mode, setMode] = useState<AgentConfigFormMode>('compact')
  const [value, setValue] = useState<AgentConfigEditorValue>(() => ({
    mode: 'form',
    config: settings ?? {},
    configText: '',
  }))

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

  /** Синхронизирует значение формы с настройками, переданными родителем. */
  useEffect(() => {
    setValue({ mode: 'form', config: settings ?? {}, configText: '' })
  }, [settings])

  /** Возвращает компактный вид при смене конфигурации. */
  useEffect(() => {
    setMode('compact')
  }, [configId])

  /** Повторяет загрузку схемы и значений простой формы. */
  const handleRetry = useCallback((): void => {
    setRequestVersion((current) => current + 1)
  }, [])

  /** Сохраняет изменённый документ формы в настройках агента. */
  const handleValueChange = useCallback(
    (next: AgentConfigEditorValue): void => {
      setValue(next)
      if (next.mode === 'raw') {
        return
      }
      onChange(pruneConfigDocument(next.config))
    },
    [onChange],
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
      onChange={handleValueChange}
      onModeChange={isModeSwitchable ? setMode : undefined}
      schema={schema}
      value={value}
    />
  )
}
