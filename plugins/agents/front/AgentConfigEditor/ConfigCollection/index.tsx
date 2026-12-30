import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useId, useState } from 'react'
import { useFieldArray, useFormContext } from 'react-hook-form'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigValue } from '../../api/contracts'
import type {
  AgentConfigFormCollectionEntry,
  AgentConfigFormFieldValue,
  AgentConfigFormValues,
} from '../../AgentConfigForm/interfaces'
import {
  collectionFormName,
  configFieldKey,
  emptyCollectionEntryValues,
} from '../../AgentConfigForm/model'
import { AgentConfigEditorConfigCollectionEntry } from './Entry'
import type { AgentConfigCollectionProps } from './interfaces'
import {
  AgentConfigEditorConfigCollectionActionsStyled,
  AgentConfigEditorConfigCollectionDescriptionStyled,
  AgentConfigEditorConfigCollectionEmptyStyled,
  AgentConfigEditorConfigCollectionEntriesStyled,
  AgentConfigEditorConfigCollectionPathStyled,
  AgentConfigEditorConfigCollectionPresetFieldStyled,
  AgentConfigEditorConfigCollectionPresetLabelStyled,
  AgentConfigEditorConfigCollectionPresetRowStyled,
  AgentConfigEditorConfigCollectionPresetSelectStyled,
  AgentConfigEditorConfigCollectionStyled,
  AgentConfigEditorConfigCollectionTitleRowStyled,
  AgentConfigEditorConfigCollectionTitleStyled,
} from './index.styles'

/** Подбирает свободный идентификатор таблицы коллекции. */
function nextUniqueKey(base: string, usedKeys: readonly string[]): string {
  if (!usedKeys.includes(base)) {
    return base
  }
  let suffix = 2
  while (usedKeys.includes(`${base}-${String(suffix)}`)) {
    suffix += 1
  }
  return `${base}-${String(suffix)}`
}

/** Преобразует значение пресета в значение поля формы. */
function presetFieldValue(value: AgentConfigValue): AgentConfigFormFieldValue {
  if (typeof value === 'boolean') {
    return value
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  return undefined
}

/** Отображает коллекцию записей настроек: словарь таблиц или массив таблиц. */
export const AgentConfigEditorConfigCollection: React.FC<
  AgentConfigCollectionProps
> = ({ collection, disabled = false }) => {
  const presetSelectId = useId()
  const form = useFormContext<AgentConfigFormValues>()
  const formName = collectionFormName(collection.id)
  const { fields, append, remove } = useFieldArray<
    AgentConfigFormValues,
    typeof formName
  >({ control: form.control, name: formName })

  const [selectedPresetId, setSelectedPresetId] = useState('')

  const presets = collection.presets ?? []
  const selectedPreset = presets.find(
    (preset) => preset.id === selectedPresetId,
  )

  /** Удаляет запись коллекции по её позиции. */
  const handleRemove = useCallback(
    (index: number): void => {
      remove(index)
    },
    [remove],
  )

  /** Добавляет пустую запись в коллекцию. */
  const handleAddEntry = useCallback((): void => {
    const values = emptyCollectionEntryValues(collection)
    if (collection.kind === 'map') {
      const entries = form.getValues(formName) ?? []
      const base =
        collection.id === 'model_providers' ? 'provider' : collection.id

      const key = nextUniqueKey(
        base,
        entries.map((entry) => entry.key),
      )

      append({ key, values })
      return
    }
    append({ key: '', values })
  }, [append, collection, form, formName])

  /** Запоминает выбранный пресет коллекции. */
  const handlePresetChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      setSelectedPresetId(event.target.value)
    },
    [],
  )

  /** Добавляет запись коллекции из выбранного пресета. */
  const handleAddPreset = useCallback((): void => {
    if (selectedPreset === undefined || collection.kind !== 'map') {
      return
    }
    const entries = form.getValues(formName) ?? []
    const key = nextUniqueKey(
      selectedPreset.id,
      entries.map((entry) => entry.key),
    )

    const presetValues: Record<string, AgentConfigFormFieldValue> = {}
    for (const [name, value] of Object.entries(selectedPreset.values)) {
      presetValues[configFieldKey([name])] = presetFieldValue(value)
    }
    const values: AgentConfigFormCollectionEntry['values'] = {
      ...emptyCollectionEntryValues(collection),
      ...presetValues,
    }

    append({ key, values })
    setSelectedPresetId('')
  }, [append, collection, form, formName, selectedPreset])

  /** Показывает описание выбранного пресета. */
  const selectedPresetDescription = selectedPreset?.description

  return (
    <AgentConfigEditorConfigCollectionStyled>
      <AgentConfigEditorConfigCollectionTitleRowStyled>
        <AgentConfigEditorConfigCollectionTitleStyled>
          {collection.title}
        </AgentConfigEditorConfigCollectionTitleStyled>
        <AgentConfigEditorConfigCollectionPathStyled>
          {collection.path.join('.')}
        </AgentConfigEditorConfigCollectionPathStyled>
      </AgentConfigEditorConfigCollectionTitleRowStyled>
      <AgentConfigEditorConfigCollectionDescriptionStyled>
        {collection.description}
      </AgentConfigEditorConfigCollectionDescriptionStyled>
      {fields.length === 0 ? (
        <AgentConfigEditorConfigCollectionEmptyStyled>
          Записей пока нет.
        </AgentConfigEditorConfigCollectionEmptyStyled>
      ) : (
        <AgentConfigEditorConfigCollectionEntriesStyled>
          {fields.map((field, index) => (
            <AgentConfigEditorConfigCollectionEntry
              collection={collection}
              disabled={disabled}
              index={index}
              key={field.id}
              onRemove={handleRemove}
            />
          ))}
        </AgentConfigEditorConfigCollectionEntriesStyled>
      )}
      <AgentConfigEditorConfigCollectionActionsStyled>
        {presets.length > 0 && collection.kind === 'map' ? (
          <AgentConfigEditorConfigCollectionPresetRowStyled>
            <AgentConfigEditorConfigCollectionPresetFieldStyled>
              <AgentConfigEditorConfigCollectionPresetLabelStyled
                htmlFor={presetSelectId}
              >
                Пресет
              </AgentConfigEditorConfigCollectionPresetLabelStyled>
              <AgentConfigEditorConfigCollectionPresetSelectStyled
                disabled={disabled}
                id={presetSelectId}
                onChange={handlePresetChange}
                value={selectedPresetId}
              >
                <option value="">Выберите пресет</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.title}
                  </option>
                ))}
              </AgentConfigEditorConfigCollectionPresetSelectStyled>
            </AgentConfigEditorConfigCollectionPresetFieldStyled>
            <Button
              isDisabled={disabled || selectedPreset === undefined}
              onPress={handleAddPreset}
              size="small"
            >
              Добавить пресет
            </Button>
          </AgentConfigEditorConfigCollectionPresetRowStyled>
        ) : null}
        <Button
          isDisabled={disabled}
          onPress={handleAddEntry}
          size="small"
          variant="ghost"
        >
          Добавить запись
        </Button>
      </AgentConfigEditorConfigCollectionActionsStyled>
      {selectedPresetDescription === undefined ? null : (
        <AgentConfigEditorConfigCollectionDescriptionStyled>
          {selectedPresetDescription}
        </AgentConfigEditorConfigCollectionDescriptionStyled>
      )}
    </AgentConfigEditorConfigCollectionStyled>
  )
}
