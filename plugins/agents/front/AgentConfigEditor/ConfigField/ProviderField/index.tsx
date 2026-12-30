import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument } from '../../../api/contracts'
import { useAgentConfigFormContext } from '../../../AgentConfigForm/context'
import type { AgentConfigFormValues } from '../../../AgentConfigForm/interfaces'
import {
  collectionFormName,
  configFieldKey,
  fieldFormName,
} from '../../../AgentConfigForm/model'
import { getConfigValue, isConfigTable } from '../../model'
import {
  AgentConfigEditorConfigFieldActionsStyled,
  AgentConfigEditorConfigFieldErrorStyled,
  AgentConfigEditorConfigFieldInputStyled,
  AgentConfigEditorConfigFieldLabelStyled,
  AgentConfigEditorConfigFieldProviderFormStyled,
  AgentConfigEditorConfigFieldSelectStyled,
} from '../index.styles'
import type { AgentConfigEditorConfigFieldProviderProps } from './interfaces'

interface ProviderPreset {
  readonly id: string
  readonly title: string
  readonly name: string
  readonly baseUrl: string
  readonly envKey: string
  readonly wireApi: 'responses' | 'chat'
}

interface ProviderDraft {
  readonly id: string
  readonly name: string
  readonly baseUrl: string
  readonly envKey: string
  readonly wireApi: 'responses' | 'chat'
}

/** Пресеты распространённых OpenAI-совместимых провайдеров. */
const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  {
    id: 'polza',
    title: 'Polza.ai',
    name: 'Polza.ai',
    baseUrl: 'https://polza.ai/api/v1/',
    envKey: 'POLZA_API_KEY',
    wireApi: 'responses',
  },
  {
    id: 'openrouter',
    title: 'OpenRouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1/',
    envKey: 'OPENROUTER_API_KEY',
    wireApi: 'chat',
  },
  {
    id: 'lmstudio',
    title: 'LM Studio',
    name: 'LM Studio',
    baseUrl: 'http://127.0.0.1:1234/v1/',
    envKey: '',
    wireApi: 'chat',
  },
  {
    id: 'ollama',
    title: 'Ollama',
    name: 'Ollama',
    baseUrl: 'http://127.0.0.1:11434/v1/',
    envKey: '',
    wireApi: 'chat',
  },
]

const EMPTY_DRAFT: ProviderDraft = {
  id: '',
  name: '',
  baseUrl: '',
  envKey: '',
  wireApi: 'chat',
}

const PROVIDERS_COLLECTION_NAME = collectionFormName('model_providers')

/** Создаёт черновик провайдера из выбранного пресета. */
function draftFromPreset(
  preset: ProviderPreset,
  usedIds: readonly string[],
): ProviderDraft {
  let id = preset.id
  let suffix = 2
  while (usedIds.includes(id)) {
    id = `${preset.id}-${String(suffix)}`
    suffix += 1
  }
  return {
    id,
    name: preset.name,
    baseUrl: preset.baseUrl,
    envKey: preset.envKey,
    wireApi: preset.wireApi,
  }
}

/** Преобразует документ в список ключей настроенных провайдеров. */
function providerKeys(
  document: AgentConfigDocument | undefined,
): readonly string[] {
  const providers =
    document === undefined
      ? undefined
      : getConfigValue(document, ['model_providers'])

  return isConfigTable(providers) ? Object.keys(providers) : []
}

/** Позволяет выбрать провайдера из config.toml или добавить нового в конфигурацию. */
export const AgentConfigEditorConfigFieldProvider: React.FC<
  AgentConfigEditorConfigFieldProviderProps
> = ({
  inputId,
  descriptionId,
  value,
  onChange,
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
  allowProviderCreate = true,
}) => {
  const form = useFormContext<AgentConfigFormValues>()
  const formContext = useAgentConfigFormContext()
  const defaultKeys = useMemo(() => providerKeys(defaults), [defaults])
  const collectionKeys = useWatch({
    control: form.control,
    name: PROVIDERS_COLLECTION_NAME,
    compute: (entries) =>
      Array.isArray(entries)
        ? entries.map((entry) => entry.key).filter((key) => key.length > 0)
        : undefined,
  })

  const baseKeys = providerKeys(formContext?.readBaseDocument())
  const keys =
    collectionKeys !== undefined && collectionKeys.length > 0
      ? collectionKeys
      : baseKeys.length > 0
        ? baseKeys
        : defaultKeys

  const inherited =
    defaults === undefined
      ? undefined
      : getConfigValue(defaults, ['model_provider'])

  const inheritedProvider =
    typeof inherited === 'string' && inherited.length > 0
      ? inherited
      : undefined

  const selected = value ?? ''
  const canAddProvider =
    allowProviderCreate &&
    Array.isArray(form.getValues(PROVIDERS_COLLECTION_NAME))

  const [isAdding, setIsAdding] = useState(false)
  const [presetId, setPresetId] = useState('polza')
  const [draft, setDraft] = useState<ProviderDraft>(() =>
    draftFromPreset(PROVIDER_PRESETS[0] as ProviderPreset, keys),
  )

  const [error, setError] = useState<string>()

  /** Сбрасывает выбранную модель при смене провайдера. */
  const clearModel = useCallback((): void => {
    const fields = form.getValues('fields')
    if (Object.prototype.hasOwnProperty.call(fields, 'model')) {
      form.setValue(fieldFormName(['model']), undefined, {
        shouldValidate: true,
      })
    }
  }, [form])

  /** Применяет выбранного существующего провайдера и сбрасывает модель. */
  const applyProvider = useCallback(
    (providerId: string): void => {
      onChange(providerId.length === 0 ? undefined : providerId)
      clearModel()
    },
    [clearModel, onChange],
  )

  /** Обрабатывает выбор провайдера или переход к форме нового. */
  const handleSelectChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      const next = event.target.value
      if (next === '__new__') {
        if (!canAddProvider) {
          return
        }
        const preset =
          PROVIDER_PRESETS.find((item) => item.id === presetId) ??
          PROVIDER_PRESETS[0]

        if (preset !== undefined) {
          setDraft(draftFromPreset(preset, keys))
        }
        setIsAdding(true)
        setError(undefined)
        return
      }
      applyProvider(next)
    },
    [applyProvider, canAddProvider, keys, presetId],
  )

  /** Начинает создание нового провайдера из выбранного пресета. */
  const handlePresetChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      const nextPresetId = event.target.value
      setPresetId(nextPresetId)
      const preset = PROVIDER_PRESETS.find((item) => item.id === nextPresetId)
      setDraft(
        preset === undefined ? EMPTY_DRAFT : draftFromPreset(preset, keys),
      )
      setError(undefined)
    },
    [keys],
  )

  /** Обновляет одно текстовое поле черновика провайдера. */
  const updateDraft = useCallback(
    (
      fieldName: 'id' | 'name' | 'baseUrl' | 'envKey' | 'wireApi',
      nextDraftValue: string,
    ): void => {
      setDraft((currentDraft) => ({
        ...currentDraft,
        [fieldName]: nextDraftValue,
      }))
      setError(undefined)
    },
    [],
  )

  /** Меняет текстовое поле черновика по событию ввода. */
  const handleDraftChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const draftField = event.target.name
      if (
        draftField === 'id' ||
        draftField === 'name' ||
        draftField === 'baseUrl' ||
        draftField === 'envKey'
      ) {
        updateDraft(draftField, event.target.value)
      }
    },
    [updateDraft],
  )

  /** Меняет протокол API черновика провайдера. */
  const handleWireApiChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      updateDraft('wireApi', event.target.value)
    },
    [updateDraft],
  )

  /** Добавляет нового провайдера в коллекцию и выбирает его. */
  const handleAddProvider = useCallback((): void => {
    const id = draft.id.trim()
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      setError('Идентификатор провайдера: латинские буквы, цифры, _ и -')
      return
    }
    if (keys.includes(id)) {
      setError('Провайдер с таким идентификатором уже есть')
      return
    }
    if (draft.name.trim().length === 0) {
      setError('Укажите название провайдера')
      return
    }
    if (draft.baseUrl.trim().length === 0) {
      setError('Укажите базовый URL провайдера')
      return
    }

    const entries = form.getValues(PROVIDERS_COLLECTION_NAME)
    if (!Array.isArray(entries)) {
      return
    }
    const envKey = draft.envKey.trim()
    const nextValues: Record<string, string | boolean | undefined> = {
      [configFieldKey(['name'])]: draft.name.trim(),
      [configFieldKey(['base_url'])]: draft.baseUrl.trim(),
      [configFieldKey(['env_key'])]: envKey.length === 0 ? undefined : envKey,
      [configFieldKey(['wire_api'])]: draft.wireApi,
    }

    form.setValue(
      PROVIDERS_COLLECTION_NAME,
      [...entries, { key: id, values: nextValues }],
      { shouldValidate: true },
    )
    onChange(id)
    clearModel()
    setIsAdding(false)
    setError(undefined)
  }, [clearModel, draft, form, keys, onChange])

  /** Закрывает форму добавления провайдера без изменений. */
  const handleCancelAdd = useCallback((): void => {
    setIsAdding(false)
    setError(undefined)
  }, [])

  const selectValue = isAdding ? '__new__' : selected

  return (
    <>
      <AgentConfigEditorConfigFieldSelectStyled
        aria-describedby={descriptionId}
        disabled={disabled}
        id={inputId}
        onChange={handleSelectChange}
        value={selectValue}
      >
        <option value="">
          {inheritedProvider === undefined
            ? 'Выберите провайдера'
            : `${defaultsLabel}: ${inheritedProvider}`}
        </option>
        {keys.map((key) => (
          <option key={key} value={key}>
            {key}
          </option>
        ))}
        {selected.length > 0 && !keys.includes(selected) ? (
          <option value={selected}>{`${selected} (не настроен)`}</option>
        ) : null}
        {canAddProvider ? (
          <option value="__new__">+ Добавить нового провайдера…</option>
        ) : null}
      </AgentConfigEditorConfigFieldSelectStyled>
      {isAdding && canAddProvider ? (
        <AgentConfigEditorConfigFieldProviderFormStyled
          aria-label="Новый провайдер"
          role="group"
        >
          <AgentConfigEditorConfigFieldLabelStyled
            htmlFor={`${inputId}-preset`}
          >
            Тип провайдера
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldSelectStyled
            id={`${inputId}-preset`}
            onChange={handlePresetChange}
            value={presetId}
          >
            {PROVIDER_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.title}
              </option>
            ))}
            <option value="custom">Другой</option>
          </AgentConfigEditorConfigFieldSelectStyled>
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={`${inputId}-id`}>
            Идентификатор
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldInputStyled
            id={`${inputId}-id`}
            name="id"
            onChange={handleDraftChange}
            placeholder="polza"
            value={draft.id}
          />
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={`${inputId}-name`}>
            Название
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldInputStyled
            id={`${inputId}-name`}
            name="name"
            onChange={handleDraftChange}
            placeholder="Polza.ai"
            value={draft.name}
          />
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={`${inputId}-url`}>
            Базовый URL API
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldInputStyled
            id={`${inputId}-url`}
            name="baseUrl"
            onChange={handleDraftChange}
            placeholder="https://polza.ai/api/v1/"
            value={draft.baseUrl}
          />
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={`${inputId}-env`}>
            Переменная окружения с ключом
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldInputStyled
            id={`${inputId}-env`}
            name="envKey"
            onChange={handleDraftChange}
            placeholder="POLZA_API_KEY"
            value={draft.envKey}
          />
          <AgentConfigEditorConfigFieldLabelStyled htmlFor={`${inputId}-wire`}>
            Протокол API
          </AgentConfigEditorConfigFieldLabelStyled>
          <AgentConfigEditorConfigFieldSelectStyled
            id={`${inputId}-wire`}
            onChange={handleWireApiChange}
            value={draft.wireApi}
          >
            <option value="responses">Responses API</option>
            <option value="chat">Chat Completions</option>
          </AgentConfigEditorConfigFieldSelectStyled>
          {error === undefined ? null : (
            <AgentConfigEditorConfigFieldErrorStyled role="alert">
              {error}
            </AgentConfigEditorConfigFieldErrorStyled>
          )}
          <AgentConfigEditorConfigFieldActionsStyled>
            <Button onPress={handleAddProvider} size="small" variant="primary">
              Добавить провайдера
            </Button>
            <Button onPress={handleCancelAdd} size="small" variant="ghost">
              Отмена
            </Button>
          </AgentConfigEditorConfigFieldActionsStyled>
        </AgentConfigEditorConfigFieldProviderFormStyled>
      ) : null}
    </>
  )
}
