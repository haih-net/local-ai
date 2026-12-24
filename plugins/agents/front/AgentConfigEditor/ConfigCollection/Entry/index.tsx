import type React from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type {
  AgentConfigDocument,
  AgentConfigFieldSchema,
} from '../../../api/contracts'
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

/** Проверяет допустимость идентификатора таблицы в коллекции. */
function validateMapKey(
  value: string,
  usedKeys: readonly string[],
): string | undefined {
  if (value.length === 0) {
    return 'Укажите идентификатор'
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(value)) {
    return 'Только латиница, цифры, дефис, точка и подчёркивание'
  }
  if (usedKeys.includes(value)) {
    return 'Такой идентификатор уже есть'
  }
  return undefined
}

/** Отображает ключ, поля и удаление одной записи коллекции настроек. */
export const AgentConfigEditorConfigCollectionEntry: React.FC<
  AgentConfigCollectionEntryProps
> = ({
  collection,
  entry,
  entryKey,
  mapKey,
  usedKeys,
  disabled = false,
  onEntryChange,
  onEntryRename,
  onEntryRemove,
}) => {
  const keyInputId = useId()
  const [keyDraft, setKeyDraft] = useState(mapKey ?? '')
  const [keyError, setKeyError] = useState<string>()

  useEffect(() => {
    setKeyDraft(mapKey ?? '')
    setKeyError(undefined)
  }, [mapKey])

  /** Применяет изменённый документ записи к родительской коллекции. */
  const handleEntryDocumentChange = useCallback(
    (nextEntry: AgentConfigDocument): void => {
      onEntryChange(entryKey, nextEntry)
    },
    [entryKey, onEntryChange],
  )

  /** Удаляет запись из коллекции. */
  const handleRemove = useCallback((): void => {
    onEntryRemove(entryKey)
  }, [entryKey, onEntryRemove])

  /** Обновляет черновик идентификатора таблицы. */
  const handleKeyDraftChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setKeyDraft(event.target.value)
      setKeyError(undefined)
    },
    [],
  )

  /** Подтверждает переименование таблицы коллекции. */
  const commitMapKey = useCallback((): void => {
    if (mapKey === undefined) {
      return
    }
    const nextKey = keyDraft.trim()
    if (nextKey === mapKey) {
      return
    }
    const problem = validateMapKey(
      nextKey,
      usedKeys.filter((key) => key !== mapKey),
    )

    if (problem !== undefined) {
      setKeyError(problem)
      return
    }
    onEntryRename(mapKey, nextKey)
  }, [keyDraft, mapKey, onEntryRename, usedKeys])

  /** Применяет новое имя таблицы при потере фокуса. */
  const handleKeyBlur = useCallback((): void => {
    commitMapKey()
  }, [commitMapKey])

  /** Применяет новое имя таблицы по Enter. */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === 'Enter') {
        event.preventDefault()
        commitMapKey()
      }
    },
    [commitMapKey],
  )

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

  return (
    <AgentConfigEditorConfigCollectionEntryStyled>
      <AgentConfigEditorConfigCollectionEntryHeaderStyled>
        {collection.key.kind === 'entry' ? (
          <AgentConfigEditorConfigCollectionEntryKeyStyled>
            <AgentConfigEditorConfigCollectionEntryKeyLabelStyled
              htmlFor={keyInputId}
            >
              {collection.key.label}
            </AgentConfigEditorConfigCollectionEntryKeyLabelStyled>
            <AgentConfigEditorConfigCollectionEntryKeyInputStyled
              disabled={disabled}
              id={keyInputId}
              onBlur={handleKeyBlur}
              onChange={handleKeyDraftChange}
              onKeyDown={handleKeyDown}
              placeholder={collection.key.placeholder}
              value={keyDraft}
            />
            {keyError !== undefined ? (
              <AgentConfigEditorConfigCollectionEntryErrorStyled role="alert">
                {keyError}
              </AgentConfigEditorConfigCollectionEntryErrorStyled>
            ) : null}
          </AgentConfigEditorConfigCollectionEntryKeyStyled>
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
            document={entry}
            field={arrayKeyField}
            onDocumentChange={handleEntryDocumentChange}
          />
        )}
        {collection.fields.map((field) => (
          <AgentConfigEditorConfigField
            disabled={disabled}
            document={entry}
            field={field}
            key={field.path.join('.')}
            onDocumentChange={handleEntryDocumentChange}
          />
        ))}
      </AgentConfigEditorConfigCollectionEntryFieldsStyled>
    </AgentConfigEditorConfigCollectionEntryStyled>
  )
}
