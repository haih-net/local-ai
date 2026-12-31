import type React from 'react'
import { useCallback, useState } from 'react'
import type { ControllerProps } from 'react-hook-form'
import { Controller, useFormContext, useWatch } from 'react-hook-form'

import { useAgentConfigFormContext } from '../AgentConfigForm/context'
import type { AgentConfigFormValues } from '../AgentConfigForm/interfaces'
import {
  configFieldKey,
  editorValueFromFormValues,
  fieldFormName,
  formValuesFromEditorValue,
} from '../AgentConfigForm/model'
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
  issues = [],
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
  basicGroupIds = ['model'],
  isFullForm = false,
  allowProviderCreate = true,
  excludedFieldPaths = [],
}) => {
  const form = useFormContext<AgentConfigFormValues>()
  const formContext = useAgentConfigFormContext()
  const editorMode = useWatch({ control: form.control, name: 'mode' })
  const [error, setError] = useState<string>()
  const [showAdvanced, setShowAdvanced] = useState(false)
  const isFormMode = editorMode !== 'raw'
  const excludedKeys = new Set(excludedFieldPaths.map(configFieldKey))
  const visibleGroups = schema.groups.map((group) => ({
    ...group,
    fields: group.fields.filter(
      (field) => !excludedKeys.has(configFieldKey(field.path)),
    ),
  }))

  const basicGroups = isFullForm
    ? visibleGroups
    : visibleGroups.filter((group) => basicGroupIds.includes(group.id))

  const advancedGroups = isFullForm
    ? []
    : visibleGroups.filter((group) => !basicGroupIds.includes(group.id))

  const isAdvancedVisible = isFullForm || showAdvanced

  /** Переводит редактор из сырого TOML в форму после разбора текста. */
  const handleSelectForm = useCallback((): void => {
    if (isFormMode) {
      return
    }
    const rawText = form.getValues('rawText')
    const parsed = parseConfigText(rawText)
    if (parsed.config === undefined) {
      form.setError('rawText', {
        message: parsed.error ?? 'Не удалось разобрать TOML',
      })
      return
    }
    form.clearErrors('rawText')
    setError(undefined)
    const nextValue = {
      mode: 'form' as const,
      config: parsed.config,
      configText: rawText,
    }

    if (formContext === undefined) {
      form.reset(formValuesFromEditorValue(schema, nextValue))
      return
    }
    formContext.replaceValue(nextValue)
  }, [form, formContext, isFormMode, schema])

  /** Переводит редактор из формы в сырой TOML, сериализуя документ. */
  const handleSelectRaw = useCallback((): void => {
    if (!isFormMode) {
      return
    }
    const current =
      formContext?.readValue() ??
      editorValueFromFormValues(schema, form.getValues())

    const serialized = serializeConfigDocument(current.config)
    if (serialized.text === undefined) {
      setError(serialized.error ?? 'Не удалось сериализовать конфигурацию')
      return
    }
    setError(undefined)
    form.setValue('rawText', serialized.text)
    form.setValue('mode', 'raw')
  }, [form, formContext, isFormMode, schema])

  /** Переключает показ расширенных групп и коллекций настроек. */
  const handleToggleAdvanced = useCallback((): void => {
    setShowAdvanced((current) => !current)
  }, [])

  /** Показывает поле сырого TOML с ошибкой проверки yup. */
  const renderRawTextarea = useCallback<
    ControllerProps<AgentConfigFormValues, 'rawText'>['render']
  >(
    ({ field, fieldState }) => (
      <>
        <AgentConfigEditorRawTextareaStyled
          aria-invalid={fieldState.error !== undefined}
          aria-label="Сырой TOML"
          disabled={disabled}
          name={field.name}
          onBlur={field.onBlur}
          onChange={field.onChange}
          ref={field.ref}
          spellCheck={false}
          value={typeof field.value === 'string' ? field.value : ''}
        />
        {fieldState.error === undefined ? null : (
          <AgentConfigEditorErrorStyled role="alert">
            {fieldState.error.message}
          </AgentConfigEditorErrorStyled>
        )}
      </>
    ),
    [disabled],
  )

  return (
    <AgentConfigEditorStyled>
      <AgentConfigEditorModeSwitchStyled
        aria-label="Режим редактирования"
        role="group"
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
                  field={field}
                  key={field.path.join('.')}
                  name={fieldFormName(field.path)}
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
                      field={field}
                      key={field.path.join('.')}
                      name={fieldFormName(field.path)}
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
                  key={collection.id}
                />
              ))}
            </>
          ) : null}
        </AgentConfigEditorSectionsStyled>
      ) : (
        <Controller
          control={form.control}
          name="rawText"
          render={renderRawTextarea}
        />
      )}
      {error === undefined ? null : (
        <AgentConfigEditorErrorStyled role="alert">
          {error}
        </AgentConfigEditorErrorStyled>
      )}
    </AgentConfigEditorStyled>
  )
}
