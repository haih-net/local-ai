import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'

import { Button } from '@local-ai/ui-kit'

import { AgentConfigEditor } from '../AgentConfigEditor'
import { AgentConfigEditorConfigField } from '../AgentConfigEditor/ConfigField'
import { AgentConfigFormContext } from './context'
import { useAgentConfigForm } from './hooks/useAgentConfigForm'
import type { AgentConfigFormProps } from './interfaces'
import {
  configFieldKey,
  fieldFormName,
  mergeConfigDocuments,
  quickFieldsOf,
  schemaDefaultsOf,
  schemaFieldsByPaths,
} from './model'
import {
  AgentConfigFormActionsStyled,
  AgentConfigFormCompactStyled,
  AgentConfigFormDescriptionStyled,
  AgentConfigFormFieldsStyled,
  AgentConfigFormLeadingStyled,
  AgentConfigFormModeButtonStyled,
  AgentConfigFormStyled,
  AgentConfigFormTitleStyled,
} from './index.styles'

/**
 * Показывает настройки агента одной формой в двух режимах: компактном
 * (только главные настройки) и полном (все поля и коллекции). Значения живут
 * в react-hook-form, проверяются yup-схемой по схеме настроек, а каждое поле
 * подписано только на своё значение.
 */
export const AgentConfigForm: React.FC<AgentConfigFormProps> = ({
  schema,
  value,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = 'Сохранить',
  showSubmitAction = true,
  formId,
  defaults,
  defaultsLabel = 'По умолчанию',
  disabled = false,
  allowProviderCreate = true,
  issues,
  leadingFieldPaths = [],
  mode,
  onModeChange,
}) => {
  const { form, submit, readValue, replaceValue, readBaseDocument, resetForm } =
    useAgentConfigForm({
      schema,
      value,
      onChange,
    })

  const editorMode = useWatch({ control: form.control, name: 'mode' })
  const onSubmitRef = useRef(onSubmit)

  onSubmitRef.current = onSubmit

  const formContextValue = useMemo(
    () => ({ readValue, replaceValue, readBaseDocument }),
    [readBaseDocument, readValue, replaceValue],
  )

  const leadingFields = useMemo(
    () => schemaFieldsByPaths(schema, leadingFieldPaths),
    [leadingFieldPaths, schema],
  )

  const leadingKeys = useMemo(
    () => new Set(leadingFields.map((field) => configFieldKey(field.path))),
    [leadingFields],
  )

  const leadingDefaults = useMemo(
    () => mergeConfigDocuments(schemaDefaultsOf(leadingFields), defaults ?? {}),
    [defaults, leadingFields],
  )

  const quickFields = useMemo(
    () =>
      quickFieldsOf(schema).filter(
        (field) => !leadingKeys.has(configFieldKey(field.path)),
      ),
    [leadingKeys, schema],
  )

  const quickDefaults = useMemo(
    () => mergeConfigDocuments(schemaDefaultsOf(quickFields), defaults ?? {}),
    [defaults, quickFields],
  )

  const handleSubmit = useMemo(
    () =>
      submit((nextValue) => {
        onSubmitRef.current?.(nextValue)
      }),
    [submit],
  )

  /** Переключает форму между компактным и полным режимом. */
  const handleToggleMode = useMemo(
    () => (): void => {
      onModeChange?.(mode === 'compact' ? 'full' : 'compact')
    },
    [mode, onModeChange],
  )

  const [pendingCancelReset, setPendingCancelReset] = useState(false)
  const onCancelRef = useRef(onCancel)
  const resetFormRef = useRef(resetForm)

  onCancelRef.current = onCancel
  resetFormRef.current = resetForm

  /** Закрывает форму и сбрасывает её, только если она осталась смонтированной. */
  const handleCancel = useCallback((): void => {
    onCancelRef.current?.()
    setPendingCancelReset(true)
  }, [])

  /** Сбрасывает форму после отмены, если родитель не размонтировал её. */
  useEffect(() => {
    if (!pendingCancelReset) {
      return
    }
    setPendingCancelReset(false)
    resetFormRef.current()
  }, [pendingCancelReset])

  const isCompact = mode === 'compact' && editorMode !== 'raw'

  return (
    <FormProvider {...form}>
      <AgentConfigFormContext.Provider value={formContextValue}>
        <AgentConfigFormStyled
          aria-busy={disabled}
          id={formId}
          noValidate
          onSubmit={handleSubmit}
        >
          {leadingFields.length === 0 ? null : (
            <AgentConfigFormLeadingStyled>
              {leadingFields.map((field) => (
                <AgentConfigEditorConfigField
                  allowProviderCreate={allowProviderCreate}
                  defaults={leadingDefaults}
                  defaultsLabel={defaultsLabel}
                  disabled={disabled}
                  field={field}
                  key={field.path.join('.')}
                  name={fieldFormName(field.path)}
                />
              ))}
            </AgentConfigFormLeadingStyled>
          )}
          {isCompact ? (
            <AgentConfigFormCompactStyled>
              <AgentConfigFormTitleStyled>
                Контекст и инструменты
              </AgentConfigFormTitleStyled>
              <AgentConfigFormDescriptionStyled>
                Главные настройки, которые влияют на объём запроса к модели.
                Невыбранное значение берётся по умолчанию; остальные параметры —
                в полной форме.
              </AgentConfigFormDescriptionStyled>
              <AgentConfigFormFieldsStyled>
                {quickFields.map((field) => (
                  <AgentConfigEditorConfigField
                    allowProviderCreate={allowProviderCreate}
                    defaults={quickDefaults}
                    defaultsLabel={defaultsLabel}
                    disabled={disabled}
                    field={field}
                    key={field.path.join('.')}
                    name={fieldFormName(field.path)}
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
              excludedFieldPaths={leadingFieldPaths}
              isFullForm
              issues={issues}
              schema={schema}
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
          {onSubmit === undefined || !showSubmitAction ? null : (
            <AgentConfigFormActionsStyled>
              {onCancel === undefined ? null : (
                <Button
                  isDisabled={disabled}
                  onPress={handleCancel}
                  type="button"
                  variant="default"
                >
                  Отмена
                </Button>
              )}
              <Button isDisabled={disabled} type="submit" variant="primary">
                {submitLabel}
              </Button>
            </AgentConfigFormActionsStyled>
          )}
        </AgentConfigFormStyled>
      </AgentConfigFormContext.Provider>
    </FormProvider>
  )
}
