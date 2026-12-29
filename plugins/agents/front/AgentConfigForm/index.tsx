import type React from 'react'
import { useCallback, useMemo } from 'react'

import type { AgentConfigDocument } from '../api/contracts'
import { AgentConfigEditor } from '../AgentConfigEditor'
import { AgentConfigEditorConfigField } from '../AgentConfigEditor/ConfigField'
import type { AgentConfigFormProps } from './interfaces'
import { mergeConfigDocuments, quickFieldsOf, schemaDefaultsOf } from './model'
import {
  AgentConfigFormCompactStyled,
  AgentConfigFormDescriptionStyled,
  AgentConfigFormFieldsStyled,
  AgentConfigFormModeButtonStyled,
  AgentConfigFormStyled,
  AgentConfigFormTitleStyled,
} from './index.styles'

/**
 * Показывает настройки агента одной формой в двух режимах: компактном
 * (только главные настройки) и полном (все поля и коллекции).
 */
export const AgentConfigForm: React.FC<AgentConfigFormProps> = ({
  schema,
  value,
  onChange,
  defaults,
  defaultsLabel = 'По умолчанию',
  disabled = false,
  allowProviderCreate = true,
  issues,
  mode,
  onModeChange,
}) => {
  const quickFields = useMemo(() => quickFieldsOf(schema), [schema])
  const quickDefaults = useMemo(
    () => mergeConfigDocuments(schemaDefaultsOf(quickFields), defaults ?? {}),
    [defaults, quickFields],
  )

  /** Передаёт изменённый документ формы в значение редактора. */
  const handleDocumentChange = useCallback(
    (config: AgentConfigDocument): void => {
      onChange({ ...value, mode: 'form', config })
    },
    [onChange, value],
  )

  /** Переключает форму между компактным и полным режимом. */
  const handleToggleMode = useCallback((): void => {
    onModeChange?.(mode === 'compact' ? 'full' : 'compact')
  }, [mode, onModeChange])

  if (value.mode === 'raw') {
    return (
      <AgentConfigFormStyled>
        <AgentConfigEditor
          allowProviderCreate={allowProviderCreate}
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          disabled={disabled}
          isFullForm
          issues={issues}
          onChange={onChange}
          schema={schema}
          value={value}
        />
      </AgentConfigFormStyled>
    )
  }

  return (
    <AgentConfigFormStyled>
      {mode === 'compact' ? (
        <AgentConfigFormCompactStyled>
          <AgentConfigFormTitleStyled>
            Контекст и инструменты
          </AgentConfigFormTitleStyled>
          <AgentConfigFormDescriptionStyled>
            Главные настройки, которые влияют на объём запроса к модели.
            Невыбранное значение берётся по умолчанию; остальные параметры — в
            полной форме.
          </AgentConfigFormDescriptionStyled>
          <AgentConfigFormFieldsStyled>
            {quickFields.map((field) => (
              <AgentConfigEditorConfigField
                allowProviderCreate={allowProviderCreate}
                defaults={quickDefaults}
                defaultsLabel={defaultsLabel}
                disabled={disabled}
                document={value.config}
                field={field}
                key={field.path.join('.')}
                onDocumentChange={handleDocumentChange}
              />
            ))}
          </AgentConfigFormFieldsStyled>
        </AgentConfigFormCompactStyled>
      ) : (
        <AgentConfigEditor
          allowProviderCreate={allowProviderCreate}
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          disabled={disabled}
          isFullForm
          issues={issues}
          onChange={onChange}
          schema={schema}
          value={value}
        />
      )}
      {onModeChange === undefined ? null : (
        <AgentConfigFormModeButtonStyled
          disabled={disabled}
          onClick={handleToggleMode}
          type="button"
        >
          {mode === 'compact'
            ? 'Показать все настройки'
            : 'Свернуть до главного'}
        </AgentConfigFormModeButtonStyled>
      )}
    </AgentConfigFormStyled>
  )
}
