import type React from 'react'
import { useCallback, useId } from 'react'
import type { ChangeEvent } from 'react'

import { TriStateCheckbox } from '@local-ai/ui-kit'

import type {
  AgentConfigFieldSchema,
  AgentConfigValue,
} from '../../api/contracts'
import type { AgentConfigFieldProps } from './interfaces'
import { AgentConfigEditorConfigFieldModel } from './ModelField'
import { AgentConfigEditorConfigFieldProvider } from './ProviderField'
import { getConfigValue, setConfigValue } from '../model'
import {
  AgentConfigEditorConfigFieldCheckboxRowStyled,
  AgentConfigEditorConfigFieldDescriptionStyled,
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

/** Преобразует значение поля в строку для ввода. */
function valueToText(value: AgentConfigValue | undefined): string {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .join('\n')
  }
  return ''
}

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

/** Преобразует текст списка в массив непустых строк. */
function parseListText(text: string): readonly string[] | undefined {
  const items = text
    .split('\n')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)

  return items.length === 0 ? undefined : items
}

/** Отображает одно поле настроек согласно описанию его типа. */
export const AgentConfigEditorConfigField: React.FC<AgentConfigFieldProps> = ({
  field,
  document,
  onDocumentChange,
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
  allowProviderCreate = true,
}) => {
  const inputId = useId()
  const descriptionId = useId()
  const value = getConfigValue(document, field.path)
  const textValue = valueToText(value)
  const inheritedValue =
    defaults === undefined
      ? field.default
      : (getConfigValue(defaults, field.path) ?? field.default)

  const inheritedText = formatInheritedValue(inheritedValue, field)

  /** Применяет новое значение поля, сохраняя остальной документ. */
  const applyValue = useCallback(
    (nextValue: AgentConfigValue | undefined): void => {
      onDocumentChange(setConfigValue(document, field.path, nextValue))
    },
    [document, field.path, onDocumentChange],
  )

  /** Обрабатывает ввод текста, числа или списка строк. */
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      const raw = event.target.value

      if (field.type === 'number') {
        if (raw.trim().length === 0) {
          applyValue(undefined)
          return
        }
        const parsed = Number(raw)
        applyValue(Number.isFinite(parsed) ? parsed : undefined)
        return
      }

      if (field.type === 'list') {
        applyValue(parseListText(raw))
        return
      }

      applyValue(raw.length === 0 ? undefined : raw)
    },
    [applyValue, field.type],
  )

  /** Обрабатывает выбор варианта из выпадающего списка. */
  const handleSelectChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      const raw = event.target.value
      applyValue(raw.length === 0 ? undefined : raw)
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
          document={document}
          field={field}
          inputId={inputId}
          onDocumentChange={onDocumentChange}
        />
      ) : null}
      {field.type === 'model' ? (
        <AgentConfigEditorConfigFieldModel
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          descriptionId={descriptionId}
          disabled={disabled}
          document={document}
          field={field}
          inputId={inputId}
          onDocumentChange={onDocumentChange}
        />
      ) : null}
      {field.type === 'select' ? (
        <AgentConfigEditorConfigFieldSelectStyled
          aria-describedby={descriptionId}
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
          disabled={disabled}
          id={inputId}
          onChange={handleChange}
          placeholder={field.placeholder ?? ''}
          rows={field.type === 'list' ? 3 : 4}
          value={textValue}
        />
      ) : null}
      {field.type === 'text' || field.type === 'number' ? (
        <AgentConfigEditorConfigFieldInputStyled
          aria-describedby={descriptionId}
          disabled={disabled}
          id={inputId}
          onChange={handleChange}
          placeholder={field.placeholder ?? ''}
          type={field.type === 'number' ? 'number' : 'text'}
          value={textValue}
        />
      ) : null}
      <AgentConfigEditorConfigFieldDescriptionStyled id={descriptionId}>
        {field.description}
        {field.type === 'list' ? ' · по одному значению в строке' : ''}
      </AgentConfigEditorConfigFieldDescriptionStyled>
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
