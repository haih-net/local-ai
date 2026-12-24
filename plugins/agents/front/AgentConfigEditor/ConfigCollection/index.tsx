import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useId, useMemo, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type {
  AgentConfigCollectionSchema,
  AgentConfigDocument,
  AgentConfigValue,
} from '../../api/contracts'
import { getConfigValue, isConfigTable, setConfigValue } from '../model'
import { AgentConfigEditorConfigCollectionEntry } from './Entry'
import type { AgentConfigCollectionProps } from './interfaces'
import {
  AgentConfigEditorConfigCollectionActionsStyled,
  AgentConfigEditorConfigCollectionDescriptionStyled,
  AgentConfigEditorConfigCollectionEmptyStyled,
  AgentConfigEditorConfigCollectionEntriesStyled,
  AgentConfigEditorConfigCollectionPresetFieldStyled,
  AgentConfigEditorConfigCollectionPresetLabelStyled,
  AgentConfigEditorConfigCollectionPresetRowStyled,
  AgentConfigEditorConfigCollectionPathStyled,
  AgentConfigEditorConfigCollectionPresetSelectStyled,
  AgentConfigEditorConfigCollectionStyled,
  AgentConfigEditorConfigCollectionTitleRowStyled,
  AgentConfigEditorConfigCollectionTitleStyled,
} from './index.styles'

interface CollectionEntryView {
  readonly id: string
  readonly entryKey: string
  readonly mapKey?: string
  readonly position: number
  readonly entry: AgentConfigDocument
}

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

/** Собирает записи коллекции из документа конфигурации. */
function collectEntries(
  collection: AgentConfigCollectionSchema,
  raw: AgentConfigValue | undefined,
): readonly CollectionEntryView[] {
  const empty: AgentConfigDocument = {}

  if (collection.kind === 'map') {
    if (!isConfigTable(raw)) {
      return []
    }
    return Object.entries(raw).map(([key, value], position) => ({
      id: `map:${key}`,
      entryKey: key,
      mapKey: key,
      position,
      entry: isConfigTable(value) ? value : empty,
    }))
  }

  if (!Array.isArray(raw)) {
    return []
  }
  return raw.map((value, position) => ({
    id: `array:${String(position)}`,
    entryKey: `array:${String(position)}`,
    position,
    entry: isConfigTable(value) ? value : empty,
  }))
}

/** Отображает коллекцию записей настроек: словарь таблиц или массив таблиц. */
export const AgentConfigEditorConfigCollection: React.FC<
  AgentConfigCollectionProps
> = ({ collection, document, onDocumentChange, disabled = false }) => {
  const presetSelectId = useId()
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const raw = getConfigValue(document, collection.path)
  const entries = useMemo(
    () => collectEntries(collection, raw),
    [collection, raw],
  )

  const usedKeys = useMemo(
    () => entries.map((view) => view.entryKey),
    [entries],
  )

  const presets = collection.presets ?? []
  const selectedPreset = presets.find(
    (preset) => preset.id === selectedPresetId,
  )

  /** Записывает коллекцию в документ или удаляет её, если записей не осталось. */
  const applyCollection = useCallback(
    (value: AgentConfigValue | undefined): void => {
      onDocumentChange(setConfigValue(document, collection.path, value))
    },
    [collection.path, document, onDocumentChange],
  )

  /** Изменяет одну запись коллекции по её ключу. */
  const handleEntryChange = useCallback(
    (entryKey: string, nextEntry: AgentConfigDocument): void => {
      if (collection.kind === 'map') {
        const table: Record<string, AgentConfigValue> = isConfigTable(raw)
          ? raw
          : {}

        applyCollection({ ...table, [entryKey]: nextEntry })
        return
      }
      const target = entries.find((view) => view.entryKey === entryKey)
      if (target === undefined) {
        return
      }
      const nextItems = entries.map((view) =>
        view.position === target.position ? nextEntry : view.entry,
      )

      applyCollection(nextItems)
    },
    [applyCollection, collection.kind, entries, raw],
  )

  /** Удаляет запись коллекции. */
  const handleEntryRemove = useCallback(
    (entryKey: string): void => {
      if (collection.kind === 'map') {
        const table: Record<string, AgentConfigValue> = isConfigTable(raw)
          ? raw
          : {}

        const remaining = Object.entries(table).filter(
          ([key]) => key !== entryKey,
        )

        applyCollection(
          remaining.length === 0 ? undefined : Object.fromEntries(remaining),
        )
        return
      }
      const target = entries.find((view) => view.entryKey === entryKey)
      if (target === undefined) {
        return
      }
      const remaining = entries
        .filter((view) => view.position !== target.position)
        .map((view) => view.entry)

      applyCollection(remaining.length === 0 ? undefined : remaining)
    },
    [applyCollection, collection.kind, entries, raw],
  )

  /** Переименовывает таблицу словаря, сохраняя порядок записей. */
  const handleEntryRename = useCallback(
    (oldKey: string, newKey: string): void => {
      if (collection.kind !== 'map' || !isConfigTable(raw)) {
        return
      }
      const rebuilt = Object.entries(raw).map(([key, value]) =>
        key === oldKey ? ([newKey, value] as const) : ([key, value] as const),
      )

      applyCollection(Object.fromEntries(rebuilt))
    },
    [applyCollection, collection.kind, raw],
  )

  /** Добавляет пустую запись в коллекцию. */
  const handleAddEntry = useCallback((): void => {
    if (collection.kind === 'map') {
      const table: Record<string, AgentConfigValue> = isConfigTable(raw)
        ? raw
        : {}

      const key = nextUniqueKey(
        collection.id === 'model_providers' ? 'provider' : collection.id,
        Object.keys(table),
      )

      applyCollection({ ...table, [key]: {} })
      return
    }
    applyCollection([...entries.map((view) => view.entry), {}])
  }, [applyCollection, collection.id, collection.kind, entries, raw])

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
    const table: Record<string, AgentConfigValue> = isConfigTable(raw)
      ? raw
      : {}

    const key = nextUniqueKey(selectedPreset.id, Object.keys(table))
    const values: Record<string, AgentConfigValue> = {}
    for (const [name, value] of Object.entries(selectedPreset.values)) {
      values[name] = value
    }
    applyCollection({ ...table, [key]: values })
    setSelectedPresetId('')
  }, [applyCollection, collection.kind, raw, selectedPreset])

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
      {entries.length === 0 ? (
        <AgentConfigEditorConfigCollectionEmptyStyled>
          Записей пока нет.
        </AgentConfigEditorConfigCollectionEmptyStyled>
      ) : (
        <AgentConfigEditorConfigCollectionEntriesStyled>
          {entries.map((view) => (
            <AgentConfigEditorConfigCollectionEntry
              collection={collection}
              disabled={disabled}
              entry={view.entry}
              entryKey={view.entryKey}
              key={view.id}
              mapKey={view.mapKey}
              onEntryChange={handleEntryChange}
              onEntryRemove={handleEntryRemove}
              onEntryRename={handleEntryRename}
              usedKeys={usedKeys}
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
      {selectedPreset === undefined ? null : (
        <AgentConfigEditorConfigCollectionDescriptionStyled>
          {selectedPreset.description}
        </AgentConfigEditorConfigCollectionDescriptionStyled>
      )}
    </AgentConfigEditorConfigCollectionStyled>
  )
}
