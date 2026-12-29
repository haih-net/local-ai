import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useState } from 'react'

import type { AgentConfigDocument } from '../api/contracts'
import { AgentConfigEditorConfigCollection } from './ConfigCollection'
import { AgentConfigEditorConfigField } from './ConfigField'
import type { AgentConfigEditorProps } from './interfaces'
import { parseConfigText, serializeConfigDocument } from './model'
import {
  AgentConfigEditorAdvancedToggleStyled,
  AgentConfigEditorCollectionsTitleStyled,
  AgentConfigEditorErrorStyled,
  AgentConfigEditorGroupDescriptionStyled,
  AgentConfigEditorGroupStyled,
  AgentConfigEditorGroupTitleStyled,
  AgentConfigEditorIssuesStyled,
  AgentConfigEditorModeButtonStyled,
  AgentConfigEditorModeSwitchStyled,
  AgentConfigEditorRawTextareaStyled,
  AgentConfigEditorSectionsStyled,
  AgentConfigEditorStyled,
} from './index.styles'

/** Редактирует config.toml агента в виде формы или сырого TOML-текста. */
export const AgentConfigEditor: React.FC<AgentConfigEditorProps> = ({
  schema,
  value,
  onChange,
  issues = [],
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
  basicGroupIds = ['model'],
  isFullForm = false,
  allowProviderCreate = true,
}) => {
  const [error, setError] = useState<string>()
  const [showAdvanced, setShowAdvanced] = useState(false)
  const isFormMode = value.mode === 'form'
  const basicGroups = isFullForm
    ? schema.groups
    : schema.groups.filter((group) => basicGroupIds.includes(group.id))

  const advancedGroups = isFullForm
    ? []
    : schema.groups.filter((group) => !basicGroupIds.includes(group.id))

  const isAdvancedVisible = isFullForm || showAdvanced

  const rawParseResult =
    value.mode === 'raw' ? parseConfigText(value.configText) : undefined

  const visibleError = rawParseResult?.error ?? error

  /** Применяет новую структуру документа из формы. */
  const handleDocumentChange = useCallback(
    (config: AgentConfigDocument): void => {
      setError(undefined)
      onChange({ ...value, mode: 'form', config })
    },
    [onChange, value],
  )

  /** Переводит редактор из сырого TOML в форму после разбора текста. */
  const handleSelectForm = useCallback((): void => {
    if (isFormMode) {
      return
    }
    const parsed = parseConfigText(value.configText)
    if (parsed.config === undefined) {
      setError(parsed.error ?? 'Не удалось разобрать TOML')
      return
    }
    setError(undefined)
    onChange({
      mode: 'form',
      config: parsed.config,
      configText: value.configText,
    })
  }, [isFormMode, onChange, value.configText])

  /** Переводит редактор из формы в сырой TOML, сериализуя документ. */
  const handleSelectRaw = useCallback((): void => {
    if (!isFormMode) {
      return
    }
    const serialized = serializeConfigDocument(value.config)
    if (serialized.text === undefined) {
      setError(serialized.error ?? 'Не удалось сериализовать конфигурацию')
      return
    }
    setError(undefined)
    onChange({ mode: 'raw', config: value.config, configText: serialized.text })
  }, [isFormMode, onChange, value.config])

  /** Сохраняет изменённый сырой текст без переформатирования. */
  const handleRawChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setError(undefined)
      onChange({ ...value, mode: 'raw', configText: event.target.value })
    },
    [onChange, value],
  )

  /** Переключает показ расширенных групп и коллекций настроек. */
  const handleToggleAdvanced = useCallback((): void => {
    setShowAdvanced((current) => !current)
  }, [])

  return (
    <AgentConfigEditorStyled>
      <AgentConfigEditorModeSwitchStyled
        role="group"
        aria-label="Режим редактирования"
      >
        <AgentConfigEditorModeButtonStyled
          aria-pressed={isFormMode}
          disabled={disabled}
          onClick={handleSelectForm}
          type="button"
        >
          Форма
        </AgentConfigEditorModeButtonStyled>
        <AgentConfigEditorModeButtonStyled
          aria-pressed={!isFormMode}
          disabled={disabled}
          onClick={handleSelectRaw}
          type="button"
        >
          Сырой TOML
        </AgentConfigEditorModeButtonStyled>
      </AgentConfigEditorModeSwitchStyled>
      {issues.length > 0 ? (
        <AgentConfigEditorIssuesStyled>
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </AgentConfigEditorIssuesStyled>
      ) : null}
      {isFormMode ? (
        <AgentConfigEditorSectionsStyled>
          {basicGroups.map((group) => (
            <AgentConfigEditorGroupStyled key={group.id}>
              <AgentConfigEditorGroupTitleStyled>
                {group.title}
              </AgentConfigEditorGroupTitleStyled>
              <AgentConfigEditorGroupDescriptionStyled>
                {group.description}
              </AgentConfigEditorGroupDescriptionStyled>
              {group.fields.map((field) => (
                <AgentConfigEditorConfigField
                  allowProviderCreate={allowProviderCreate}
                  defaults={defaults}
                  defaultsLabel={defaultsLabel}
                  disabled={disabled}
                  document={value.config}
                  field={field}
                  key={field.path.join('.')}
                  onDocumentChange={handleDocumentChange}
                />
              ))}
            </AgentConfigEditorGroupStyled>
          ))}
          {!isFullForm &&
          (advancedGroups.length > 0 || schema.collections.length > 0) ? (
            <AgentConfigEditorAdvancedToggleStyled
              aria-expanded={showAdvanced}
              disabled={disabled}
              onClick={handleToggleAdvanced}
              type="button"
            >
              {showAdvanced
                ? 'Скрыть расширенные настройки'
                : 'Расширенные настройки'}
            </AgentConfigEditorAdvancedToggleStyled>
          ) : null}
          {isAdvancedVisible
            ? advancedGroups.map((group) => (
                <AgentConfigEditorGroupStyled key={group.id}>
                  <AgentConfigEditorGroupTitleStyled>
                    {group.title}
                  </AgentConfigEditorGroupTitleStyled>
                  <AgentConfigEditorGroupDescriptionStyled>
                    {group.description}
                  </AgentConfigEditorGroupDescriptionStyled>
                  {group.fields.map((field) => (
                    <AgentConfigEditorConfigField
                      allowProviderCreate={allowProviderCreate}
                      defaults={defaults}
                      defaultsLabel={defaultsLabel}
                      disabled={disabled}
                      document={value.config}
                      field={field}
                      key={field.path.join('.')}
                      onDocumentChange={handleDocumentChange}
                    />
                  ))}
                </AgentConfigEditorGroupStyled>
              ))
            : null}
          {isAdvancedVisible && schema.collections.length > 0 ? (
            <>
              <AgentConfigEditorCollectionsTitleStyled>
                Таблицы и коллекции
              </AgentConfigEditorCollectionsTitleStyled>
              {schema.collections.map((collection) => (
                <AgentConfigEditorConfigCollection
                  collection={collection}
                  disabled={disabled}
                  document={value.config}
                  key={collection.id}
                  onDocumentChange={handleDocumentChange}
                />
              ))}
            </>
          ) : null}
        </AgentConfigEditorSectionsStyled>
      ) : (
        <>
          <AgentConfigEditorRawTextareaStyled
            aria-label="Сырой TOML"
            disabled={disabled}
            onChange={handleRawChange}
            spellCheck={false}
            value={value.configText}
          />
        </>
      )}
      {visibleError === undefined ? null : (
        <AgentConfigEditorErrorStyled role="alert">
          {visibleError}
        </AgentConfigEditorErrorStyled>
      )}
    </AgentConfigEditorStyled>
  )
}
