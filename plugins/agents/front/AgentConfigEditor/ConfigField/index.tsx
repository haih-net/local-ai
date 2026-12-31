import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useId } from 'react'
import { useController, useFormContext, useWatch } from 'react-hook-form'

import { TriStateCheckbox } from '@local-ai/ui-kit'

import type {
  AgentConfigFieldSchema,
  AgentConfigValue,
} from '../../api/contracts'
import type {
  AgentConfigFieldFormName,
  AgentConfigFormFieldValue,
  AgentConfigFormValues,
} from '../../AgentConfigForm/interfaces'
import { getConfigValue } from '../model'
import { AgentConfigEditorConfigFieldModel } from './ModelField'
import { AgentConfigEditorConfigFieldProvider } from './ProviderField'
import type { AgentConfigFieldProps } from './interfaces'
import {
  AgentConfigEditorConfigFieldCheckboxRowStyled,
  AgentConfigEditorConfigFieldDescriptionStyled,
  AgentConfigEditorConfigFieldErrorStyled,
  AgentConfigEditorConfigFieldInheritedStyled,
  AgentConfigEditorConfigFieldInputStyled,
  AgentConfigEditorConfigFieldLabelRowStyled,
  AgentConfigEditorConfigFieldLabelStyled,
  AgentConfigEditorConfigFieldPathStyled,
  AgentConfigEditorConfigFieldSelectStyled,
  AgentConfigEditorConfigFieldStyled,
  AgentConfigEditorConfigFieldTextareaStyled,
  AgentConfigEditorConfigFieldWarningStyled,
} from './index.styles'

/** Форматирует унаследованное значение поля для подсказки. */
function formatInheritedValue(
  value: AgentConfigValue | undefined,
  field: AgentConfigFieldSchema,
): string | undefined {
  if (value === undefined) {
    return undefined
  }
  if (field.type === 'select' && typeof value === 'string') {
    return (
      field.options?.find((option) => option.value === value)?.label ?? value
    )
  }
  if (typeof value === 'boolean') {
    return value ? 'включено' : 'выключено'
  }
  if (typeof value === 'string') {
    return value.length === 0 ? 'пусто' : value
  }
  if (typeof value === 'number') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? 'пусто' : value.map(String).join(' · ')
  }
  return undefined
}

/** Отображает одно поле настроек согласно описанию его типа. */
export const AgentConfigEditorConfigField: React.FC<AgentConfigFieldProps> = ({
  name,
  field,
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
  allowProviderCreate = true,
}) => {
  const inputId = useId()
  const descriptionId = useId()
  const { control } = useFormContext<AgentConfigFormValues>()
  const { field: controllerField, fieldState } = useController<
    AgentConfigFormValues,
    AgentConfigFieldFormName
  >({ name })

  /**
   * Значение читается напрямую из формы: `useController` подставляет
   * `defaultValues`, когда поле очищено до `undefined`, и флажок с выбором
   * «не задано» перестаёт менять значение.
   */
  const watchedValue = useWatch({ control, name })
  const value: AgentConfigFormFieldValue =
    typeof watchedValue === 'string' || typeof watchedValue === 'boolean'
      ? watchedValue
      : undefined

  const errorMessage = fieldState.error?.message
  const inheritedValue =
    defaults === undefined
      ? field.default
      : (getConfigValue(defaults, field.path) ?? field.default)

  const inheritedText = formatInheritedValue(inheritedValue, field)
  const textValue = typeof value === 'string' ? value : ''

  /** Применяет изменённое значение поля к форме. */
  const applyValue = useCallback(
    (nextValue: AgentConfigFormFieldValue): void => {
      controllerField.onChange(nextValue)
    },
    [controllerField],
  )

  /** Обрабатывает ввод текста, числа или списка строк. */
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      applyValue(event.target.value)
    },
    [applyValue],
  )

  /** Обрабатывает выбор варианта из выпадающего списка. */
  const handleSelectChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      applyValue(event.target.value)
    },
    [applyValue],
  )

  /** Передаёт выбранного провайдера в форму. */
  const handleProviderChange = useCallback(
    (nextValue: string | undefined): void => {
      applyValue(nextValue)
    },
    [applyValue],
  )

  /** Передаёт выбранную модель в форму. */
  const handleModelChange = useCallback(
    (nextValue: string | undefined): void => {
      applyValue(nextValue)
    },
    [applyValue],
  )

  return (
    <AgentConfigEditorConfigFieldStyled>
      {field.type === 'boolean' ? (
        <AgentConfigEditorConfigFieldCheckboxRowStyled>
          <TriStateCheckbox
            describedBy={descriptionId}
            defaultValue={
              typeof inheritedValue === 'boolean' ? inheritedValue : undefined
            }
            id={inputId}
            isDisabled={disabled}
            onChange={applyValue}
            value={typeof value === 'boolean' ? value : undefined}
          >
            {field.label}
          </TriStateCheckbox>
          <AgentConfigEditorConfigFieldPathStyled>
            {field.path.join('.')}
          </AgentConfigEditorConfigFieldPathStyled>
        </AgentConfigEditorConfigFieldCheckboxRowStyled>
      ) : (
        <AgentConfigEditorConfigFieldLabelRowStyled>
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={inputId}>
            {field.label}
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldPathStyled>
            {field.path.join('.')}
          </AgentConfigEditorConfigFieldPathStyled>
        </AgentConfigEditorConfigFieldLabelRowStyled>
      )}
      {field.type === 'provider' ? (
        <AgentConfigEditorConfigFieldProvider
          allowProviderCreate={allowProviderCreate}
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          descriptionId={descriptionId}
          disabled={disabled}
          field={field}
          inputId={inputId}
          onChange={handleProviderChange}
          value={typeof value === 'string' ? value : undefined}
        />
      ) : null}
      {field.type === 'model' ? (
        <AgentConfigEditorConfigFieldModel
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          descriptionId={descriptionId}
          disabled={disabled}
          field={field}
          inputId={inputId}
          onChange={handleModelChange}
          value={typeof value === 'string' ? value : undefined}
        />
      ) : null}
      {field.type === 'select' ? (
        <AgentConfigEditorConfigFieldSelectStyled
          aria-describedby={descriptionId}
          aria-invalid={errorMessage !== undefined}
          disabled={disabled}
          id={inputId}
          onChange={handleSelectChange}
          value={textValue}
        >
          <option value="">
            {inheritedText === undefined
              ? 'Не задано'
              : `${defaultsLabel}: ${inheritedText}`}
          </option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </AgentConfigEditorConfigFieldSelectStyled>
      ) : null}
      {field.type === 'textarea' || field.type === 'list' ? (
        <AgentConfigEditorConfigFieldTextareaStyled
          aria-describedby={descriptionId}
          aria-invalid={errorMessage !== undefined}
          disabled={disabled}
          id={inputId}
          onBlur={controllerField.onBlur}
          onChange={handleChange}
          placeholder={field.placeholder ?? ''}
          ref={controllerField.ref}
          rows={field.type === 'list' ? 3 : 4}
          value={textValue}
        />
      ) : null}
      {field.type === 'text' || field.type === 'number' ? (
        <AgentConfigEditorConfigFieldInputStyled
          aria-describedby={descriptionId}
          aria-invalid={errorMessage !== undefined}
          disabled={disabled}
          id={inputId}
          onBlur={controllerField.onBlur}
          onChange={handleChange}
          placeholder={field.placeholder ?? ''}
          ref={controllerField.ref}
          type={field.type === 'number' ? 'number' : 'text'}
          value={textValue}
        />
      ) : null}
      <AgentConfigEditorConfigFieldDescriptionStyled id={descriptionId}>
        {field.description}
        {field.type === 'list' ? ' · по одному значению в строке' : ''}
      </AgentConfigEditorConfigFieldDescriptionStyled>
      {errorMessage === undefined ? null : (
        <AgentConfigEditorConfigFieldErrorStyled role="alert">
          {errorMessage}
        </AgentConfigEditorConfigFieldErrorStyled>
      )}
      {field.warning === undefined ? null : (
        <AgentConfigEditorConfigFieldWarningStyled role="note">
          {field.warning}
        </AgentConfigEditorConfigFieldWarningStyled>
      )}
      {value === undefined && inheritedText !== undefined ? (
        <AgentConfigEditorConfigFieldInheritedStyled>
          {defaultsLabel}: {inheritedText}
        </AgentConfigEditorConfigFieldInheritedStyled>
      ) : null}
    </AgentConfigEditorConfigFieldStyled>
  )
}
