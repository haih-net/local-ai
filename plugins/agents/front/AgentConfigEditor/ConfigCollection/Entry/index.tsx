import type React from 'react'
import { useCallback, useId, useMemo } from 'react'
import type { ControllerProps } from 'react-hook-form'
import { Controller, useFormContext } from 'react-hook-form'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigFieldSchema } from '../../../api/contracts'
import type {
  AgentConfigCollectionKeyFormName,
  AgentConfigFormValues,
} from '../../../AgentConfigForm/interfaces'
import {
  collectionFieldFormName,
  collectionKeyFormName,
} from '../../../AgentConfigForm/model'
import { AgentConfigEditorConfigField } from '../../ConfigField'
import type { AgentConfigCollectionEntryProps } from './interfaces'
import {
  AgentConfigEditorConfigCollectionEntryErrorStyled,
  AgentConfigEditorConfigCollectionEntryFieldsStyled,
  AgentConfigEditorConfigCollectionEntryHeaderStyled,
  AgentConfigEditorConfigCollectionEntryKeyInputStyled,
  AgentConfigEditorConfigCollectionEntryKeyLabelStyled,
  AgentConfigEditorConfigCollectionEntryKeyStyled,
  AgentConfigEditorConfigCollectionEntryStyled,
} from './index.styles'

/** Отображает ключ, поля и удаление одной записи коллекции настроек. */
export const AgentConfigEditorConfigCollectionEntry: React.FC<
  AgentConfigCollectionEntryProps
> = ({ collection, index, disabled = false, onRemove }) => {
  const keyInputId = useId()
  const form = useFormContext<AgentConfigFormValues>()
  const arrayKeyField = useMemo<AgentConfigFieldSchema | undefined>(() => {
    if (collection.key.kind !== 'field') {
      return undefined
    }
    return {
      path: [collection.key.field],
      label: collection.key.label,
      description: 'Ключ записи коллекции',
      type: 'text',
      placeholder: collection.key.placeholder,
    }
  }, [collection.key])

  /** Удаляет запись из коллекции. */
  const handleRemove = useCallback((): void => {
    onRemove(index)
  }, [index, onRemove])

  /** Показывает поле ключа таблицы коллекции-словаря с ошибкой проверки. */
  const renderMapKey = useCallback<
    ControllerProps<
      AgentConfigFormValues,
      AgentConfigCollectionKeyFormName
    >['render']
  >(
    ({ field, fieldState }) => (
      <AgentConfigEditorConfigCollectionEntryKeyStyled>
        <AgentConfigEditorConfigCollectionEntryKeyLabelStyled
          htmlFor={keyInputId}
        >
          {collection.key.label}
        </AgentConfigEditorConfigCollectionEntryKeyLabelStyled>
        <AgentConfigEditorConfigCollectionEntryKeyInputStyled
          aria-invalid={fieldState.error !== undefined}
          disabled={disabled}
          id={keyInputId}
          name={field.name}
          onBlur={field.onBlur}
          onChange={field.onChange}
          placeholder={
            collection.key.kind === 'entry' ? collection.key.placeholder : ''
          }
          ref={field.ref}
          value={typeof field.value === 'string' ? field.value : ''}
        />
        {fieldState.error === undefined ? null : (
          <AgentConfigEditorConfigCollectionEntryErrorStyled role="alert">
            {fieldState.error.message}
          </AgentConfigEditorConfigCollectionEntryErrorStyled>
        )}
      </AgentConfigEditorConfigCollectionEntryKeyStyled>
    ),
    [collection.key, disabled, keyInputId],
  )

  return (
    <AgentConfigEditorConfigCollectionEntryStyled>
      <AgentConfigEditorConfigCollectionEntryHeaderStyled>
        {collection.key.kind === 'entry' ? (
          <Controller
            control={form.control}
            name={collectionKeyFormName(collection.id, index)}
            render={renderMapKey}
          />
        ) : null}
        <Button
          isDisabled={disabled}
          onPress={handleRemove}
          size="small"
          variant="danger"
        >
          Удалить
        </Button>
      </AgentConfigEditorConfigCollectionEntryHeaderStyled>
      <AgentConfigEditorConfigCollectionEntryFieldsStyled>
        {arrayKeyField === undefined ? null : (
          <AgentConfigEditorConfigField
            disabled={disabled}
            field={arrayKeyField}
            name={collectionFieldFormName(collection.id, index, [
              arrayKeyField.path[0] ?? '',
            ])}
          />
        )}
        {collection.fields.map((field) => (
          <AgentConfigEditorConfigField
            disabled={disabled}
            field={field}
            key={field.path.join('.')}
            name={collectionFieldFormName(collection.id, index, field.path)}
          />
        ))}
      </AgentConfigEditorConfigCollectionEntryFieldsStyled>
    </AgentConfigEditorConfigCollectionEntryStyled>
  )
}
