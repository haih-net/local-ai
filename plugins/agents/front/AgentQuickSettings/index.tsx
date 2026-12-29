import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'
import {
  fetchAgentConfig,
  fetchAgentConfigDraft,
  fetchAgentConfigSchema,
} from '../api/agentConfigs'
import { AgentConfigEditorConfigField } from '../AgentConfigEditor/ConfigField'
import { GLOBAL_CONFIG_FOLDER } from '../configFolder'
import type { AgentQuickSettingsProps } from './interfaces'
import {
  mergeConfigDocuments,
  quickFieldsOf,
  quickSettingsFromDocument,
  schemaDefaultsOf,
} from './model'
import {
  AgentQuickSettingsDescriptionStyled,
  AgentQuickSettingsErrorStyled,
  AgentQuickSettingsFieldsStyled,
  AgentQuickSettingsStatusStyled,
  AgentQuickSettingsStyled,
  AgentQuickSettingsTitleStyled,
} from './index.styles'

/** Показывает и меняет главные настройки контекста и инструментов агента. */
export const AgentQuickSettings: React.FC<AgentQuickSettingsProps> = ({
  configId,
  folder,
  defaults,
  settings,
  onChange,
  disabled = false,
}) => {
  const [schema, setSchema] = useState<AgentConfigSchema>()
  const [loadedDefaults, setLoadedDefaults] = useState<AgentConfigDocument>()
  const [loadError, setLoadError] = useState<string>()
  const [requestVersion, setRequestVersion] = useState(0)
  const hasExternalDefaults = defaults !== undefined

  /** Загружает схему настроек и значения, которые агент наследует. */
  useEffect(() => {
    let cancelled = false
    setLoadError(undefined)

    const schemaRequest = fetchAgentConfigSchema()
    const defaultsRequest = hasExternalDefaults
      ? Promise.resolve<AgentConfigDocument>({})
      : configId === undefined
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
  }, [configId, folder, hasExternalDefaults, requestVersion])

  const fields = useMemo(
    () => (schema === undefined ? [] : quickFieldsOf(schema)),
    [schema],
  )

  const inherited = useMemo(
    () =>
      mergeConfigDocuments(
        schemaDefaultsOf(fields),
        defaults ?? loadedDefaults ?? {},
      ),
    [defaults, fields, loadedDefaults],
  )

  const document = useMemo(() => settings ?? {}, [settings])

  /** Повторяет загрузку схемы и значений простой формы. */
  const handleRetry = useCallback((): void => {
    setRequestVersion((current) => current + 1)
  }, [])

  const handleDocumentChange = useCallback(
    (nextDocument: AgentConfigDocument): void => {
      onChange(quickSettingsFromDocument(fields, nextDocument, document))
    },
    [document, fields, onChange],
  )

  return (
    <AgentQuickSettingsStyled>
      <AgentQuickSettingsTitleStyled>
        Контекст и инструменты
      </AgentQuickSettingsTitleStyled>
      <AgentQuickSettingsDescriptionStyled>
        Главные настройки, которые влияют на объём запроса к модели. Невыбранное
        значение берётся по умолчанию; остальные параметры — в расширенных
        настройках.
      </AgentQuickSettingsDescriptionStyled>
      {loadError === undefined ? null : (
        <AgentQuickSettingsErrorStyled role="alert">
          {loadError}
        </AgentQuickSettingsErrorStyled>
      )}
      {schema === undefined ||
      (defaults === undefined && loadedDefaults === undefined) ? (
        loadError === undefined ? (
          <AgentQuickSettingsStatusStyled role="status">
            Загрузка настроек…
          </AgentQuickSettingsStatusStyled>
        ) : (
          <>
            <AgentQuickSettingsStatusStyled>
              Не удалось загрузить настройки агента.
            </AgentQuickSettingsStatusStyled>
            <Button onPress={handleRetry}>Повторить</Button>
          </>
        )
      ) : (
        <AgentQuickSettingsFieldsStyled>
          {fields.map((field) => (
            <AgentConfigEditorConfigField
              allowProviderCreate={false}
              defaults={inherited}
              defaultsLabel="По умолчанию"
              disabled={disabled}
              document={document}
              field={field}
              key={field.path.join('.')}
              onDocumentChange={handleDocumentChange}
            />
          ))}
        </AgentQuickSettingsFieldsStyled>
      )}
    </AgentQuickSettingsStyled>
  )
}
