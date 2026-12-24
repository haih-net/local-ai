import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Autocomplete, Button } from '@local-ai/ui-kit'

import { fetchProviderModels } from '../../../api/models'
import type { AgentProviderModel } from '../../../api/contracts'
import type { AgentConfigValue } from '../../../api/contracts'
import { getConfigValue, isConfigTable, setConfigValue } from '../../model'
import {
  AgentConfigEditorConfigFieldErrorStyled,
  AgentConfigEditorConfigFieldMessageStyled,
  AgentConfigEditorConfigFieldActionsStyled,
} from '../index.styles'
import type { AgentConfigEditorConfigFieldModelProps } from './interfaces'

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

/** Показывает выбор модели из каталога выбранного провайдера с поиском. */
export const AgentConfigEditorConfigFieldModel: React.FC<
  AgentConfigEditorConfigFieldModelProps
> = ({
  field,
  document,
  inputId,
  descriptionId,
  onDocumentChange,
  disabled = false,
  defaults,
  defaultsLabel = 'По умолчанию',
}) => {
  const providerId =
    getConfigValue(document, ['model_provider']) ??
    (defaults === undefined
      ? undefined
      : getConfigValue(defaults, ['model_provider']))

  const providers =
    getConfigValue(document, ['model_providers']) ??
    (defaults === undefined
      ? undefined
      : getConfigValue(defaults, ['model_providers']))

  const provider =
    typeof providerId === 'string' && isConfigTable(providers)
      ? providers[providerId]
      : undefined

  const providerTable = isConfigTable(provider) ? provider : undefined
  const baseUrl =
    typeof providerTable?.base_url === 'string'
      ? providerTable.base_url
      : undefined

  const envKey =
    typeof providerTable?.env_key === 'string'
      ? providerTable.env_key
      : undefined

  const currentValue = getConfigValue(document, field.path)
  const currentModel = typeof currentValue === 'string' ? currentValue : ''
  const inheritedValue =
    defaults === undefined ? undefined : getConfigValue(defaults, field.path)

  const inheritedModel =
    typeof inheritedValue === 'string' && inheritedValue.length > 0
      ? inheritedValue
      : undefined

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

  /** Записывает выбранную модель в документ конфигурации. */
  const handleValueChange = useCallback(
    (nextValue: string | undefined): void => {
      onDocumentChange(
        setConfigValue(
          document,
          field.path,
          nextValue === undefined ? undefined : (nextValue as AgentConfigValue),
        ),
      )
    },
    [document, field.path, onDocumentChange],
  )

  /** Повторяет запрос каталога моделей после ошибки. */
  const handleRetry = useCallback((): void => {
    setRetryToken((value) => value + 1)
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
        onChange={handleValueChange}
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
