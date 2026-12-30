import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'

import { Autocomplete, Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument } from '../../../api/contracts'
import { useAgentConfigFormContext } from '../../../AgentConfigForm/context'
import type { AgentConfigFormValues } from '../../../AgentConfigForm/interfaces'
import {
  collectionFormName,
  configFieldKey,
  fieldFormName,
} from '../../../AgentConfigForm/model'
import { fetchProviderModels } from '../../../api/models'
import type { AgentProviderModel } from '../../../api/contracts'
import { getConfigValue, isConfigTable } from '../../model'
import {
  AgentConfigEditorConfigFieldActionsStyled,
  AgentConfigEditorConfigFieldErrorStyled,
  AgentConfigEditorConfigFieldMessageStyled,
} from '../index.styles'
import type { AgentConfigEditorConfigFieldModelProps } from './interfaces'

const PROVIDERS_COLLECTION_NAME = collectionFormName('model_providers')

/** Форматирует размер контекста модели для подсказки в списке. */
function formatContextLength(
  contextLength: number | undefined,
): string | undefined {
  if (contextLength === undefined) {
    return undefined
  }
  if (contextLength >= 1_000_000) {
    return `${(contextLength / 1_000_000).toFixed(1)} млн токенов`
  }
  return `${Math.round(contextLength / 1000)} тыс. токенов`
}

/** Читает адрес и ключ провайдера из унаследованного документа. */
function defaultProviderInfo(
  defaults: AgentConfigDocument | undefined,
  providerId: string,
): { readonly baseUrl?: string; readonly envKey?: string } {
  if (defaults === undefined) {
    return {}
  }
  const providers = getConfigValue(defaults, ['model_providers'])
  if (!isConfigTable(providers)) {
    return {}
  }
  const provider = providers[providerId]
  if (!isConfigTable(provider)) {
    return {}
  }
  const baseUrl = provider.base_url
  const envKey = provider.env_key
  return {
    ...(typeof baseUrl === 'string' ? { baseUrl } : {}),
    ...(typeof envKey === 'string' ? { envKey } : {}),
  }
}

/** Показывает выбор модели из каталога выбранного провайдера с поиском. */
export const AgentConfigEditorConfigFieldModel: React.FC<
  AgentConfigEditorConfigFieldModelProps
> = ({
  field,
  inputId,
  descriptionId,
  value,
  onChange,
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
}) => {
  const form = useFormContext<AgentConfigFormValues>()
  const formContext = useAgentConfigFormContext()
  const inheritedValue =
    defaults === undefined ? undefined : getConfigValue(defaults, field.path)

  const inheritedModel =
    typeof inheritedValue === 'string' && inheritedValue.length > 0
      ? inheritedValue
      : undefined

  const inheritedProvider =
    defaults === undefined
      ? undefined
      : getConfigValue(defaults, ['model_provider'])

  const inheritedProviderId =
    typeof inheritedProvider === 'string' && inheritedProvider.length > 0
      ? inheritedProvider
      : undefined

  /** Читает строковое поле провайдера из значений записи или её неизвестных ключей. */
  function providerFieldValue(
    entry: {
      readonly values: Record<string, unknown>
      readonly extra?: Record<string, unknown> | undefined
    },
    name: string,
  ): string | undefined {
    const fromValues = entry.values[configFieldKey([name])]
    if (typeof fromValues === 'string') {
      return fromValues
    }
    const fromExtra = entry.extra?.[name]
    return typeof fromExtra === 'string' ? fromExtra : undefined
  }

  const providerInfo = useWatch({
    control: form.control,
    name: [fieldFormName(['model_provider']), PROVIDERS_COLLECTION_NAME],
    compute: ([providerValue, entries]) => {
      const providerId =
        typeof providerValue === 'string' && providerValue.length > 0
          ? providerValue
          : inheritedProviderId

      if (providerId === undefined) {
        return { baseUrl: undefined, envKey: undefined }
      }
      if (Array.isArray(entries)) {
        const entry = entries.find((item) => item.key === providerId)
        if (entry !== undefined) {
          return {
            baseUrl: providerFieldValue(entry, 'base_url'),
            envKey: providerFieldValue(entry, 'env_key'),
          }
        }
        const fallback = defaultProviderInfo(defaults, providerId)
        return { baseUrl: fallback.baseUrl, envKey: fallback.envKey }
      }
      const baseProvider = defaultProviderInfo(
        formContext?.readBaseDocument(),
        providerId,
      )

      if (
        baseProvider.baseUrl !== undefined ||
        baseProvider.envKey !== undefined
      ) {
        return { baseUrl: baseProvider.baseUrl, envKey: baseProvider.envKey }
      }
      const fallback = defaultProviderInfo(defaults, providerId)
      return { baseUrl: fallback.baseUrl, envKey: fallback.envKey }
    },
  })

  const baseUrl = providerInfo.baseUrl
  const envKey = providerInfo.envKey
  const currentModel = value ?? ''

  const [models, setModels] = useState<readonly AgentProviderModel[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (baseUrl === undefined || baseUrl.trim().length === 0) {
      setModels([])
      setError(undefined)
      setIsLoading(false)
      return undefined
    }

    const controller = new AbortController()
    setIsLoading(true)
    setError(undefined)
    void fetchProviderModels(
      {
        baseUrl,
        ...(envKey === undefined || envKey.length === 0 ? {} : { envKey }),
      },
      controller.signal,
    )
      .then((catalog) => {
        if (controller.signal.aborted) {
          return
        }
        setModels(catalog.models)
        setError(catalog.error)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить список моделей',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [baseUrl, envKey, retryToken])

  const options = useMemo(() => {
    const list = models.map((model) => ({
      value: model.id,
      label: model.name,
      description: [
        model.name === model.id ? undefined : model.id,
        formatContextLength(model.contextLength),
      ]
        .filter((item): item is string => item !== undefined)
        .join(' · '),
    }))

    if (
      currentModel.length > 0 &&
      !list.some((option) => option.value === currentModel)
    ) {
      list.unshift({
        value: currentModel,
        label: currentModel,
        description: 'Текущая модель',
      })
    }
    return list
  }, [currentModel, models])

  /** Повторяет запрос каталога моделей после ошибки. */
  const handleRetry = useCallback((): void => {
    setRetryToken((current) => current + 1)
  }, [])

  if (baseUrl === undefined || baseUrl.trim().length === 0) {
    return (
      <AgentConfigEditorConfigFieldMessageStyled>
        Сначала выберите или добавьте провайдера.
      </AgentConfigEditorConfigFieldMessageStyled>
    )
  }

  return (
    <>
      <Autocomplete
        describedBy={descriptionId}
        disabled={disabled}
        emptyText={isLoading ? 'Загрузка моделей…' : 'Модели не найдены'}
        id={inputId}
        isLoading={isLoading}
        loadingText="Загрузка моделей…"
        onChange={onChange}
        options={options}
        placeholder={
          inheritedModel === undefined
            ? 'Начните вводить название модели'
            : `${defaultsLabel}: ${inheritedModel}`
        }
        value={currentModel.length === 0 ? undefined : currentModel}
      />
      {error === undefined ? null : (
        <>
          <AgentConfigEditorConfigFieldErrorStyled role="alert">
            {error}
          </AgentConfigEditorConfigFieldErrorStyled>
          <AgentConfigEditorConfigFieldActionsStyled>
            <Button onPress={handleRetry} size="small" variant="ghost">
              Повторить загрузку моделей
            </Button>
          </AgentConfigEditorConfigFieldActionsStyled>
        </>
      )}
    </>
  )
}
