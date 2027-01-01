import type { FormEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { Resolver, UseFormReturn } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'

import type {
  AgentConfigDocument,
  AgentConfigSchema,
} from '../../api/contracts'
import type { AgentConfigEditorValue } from '../../AgentConfigEditor/interfaces'
import type { AgentConfigFormValues } from '../interfaces'
import {
  editorValueFromFormValues,
  editorValuesEqual,
  formValuesFromEditorValue,
} from '../model'
import { buildAgentConfigFormSchema } from '../schema'

/** Задержка перед сборкой значения редактора из изменившихся полей формы. */
const CHANGE_DEBOUNCE_MS = 300

/** Параметры хука формы настроек агента. */
export interface UseAgentConfigFormOptions {
  /** Схема настроек, по которой строятся значения и проверка yup. */
  readonly schema: AgentConfigSchema
  /** Начальное значение формы; при внешнем изменении форма сбрасывается. */
  readonly value: AgentConfigEditorValue
  /** Тихо сообщает об изменениях значения без сохранения и ререндера. */
  readonly onChange?: (value: AgentConfigEditorValue) => void
}

/** Управление формой настроек на react-hook-form и yup. */
export interface AgentConfigFormController {
  /** Экземпляр react-hook-form для формы и её полей. */
  readonly form: UseFormReturn<AgentConfigFormValues>
  /** Валидирует форму и передаёт значение редактора в обработчик. */
  readonly submit: (
    onValid: (value: AgentConfigEditorValue) => void,
  ) => (event?: FormEvent<HTMLFormElement>) => Promise<void>
  /** Возвращает текущее значение формы без проверки. */
  readonly readValue: () => AgentConfigEditorValue
  /** Заменяет значение формы и базовый документ, например при разборе TOML. */
  readonly replaceValue: (value: AgentConfigEditorValue) => void
  /** Возвращает исходный документ с ключами, которых нет в схеме. */
  readonly readBaseDocument: () => AgentConfigDocument
  /** Сбрасывает форму к последнему внешнему значению. */
  readonly resetForm: () => void
}

/**
 * Создаёт форму настроек агента: значения из документа, проверку по yup-схеме
 * из `AgentConfigSchema` и изолированные подписки полей на свои значения.
 */
export function useAgentConfigForm({
  schema,
  value,
  onChange,
}: UseAgentConfigFormOptions): AgentConfigFormController {
  const validationSchema = useMemo(
    () => buildAgentConfigFormSchema(schema),
    [schema],
  )

  const resolver = useMemo<Resolver<AgentConfigFormValues>>(
    () => yupResolver(validationSchema),
    [validationSchema],
  )

  const form = useForm<AgentConfigFormValues>({
    defaultValues: formValuesFromEditorValue(schema, value),
    resolver,
    mode: 'all',
    reValidateMode: 'onChange',
  })

  const schemaRef = useRef(schema)
  const onChangeRef = useRef(onChange)
  const appliedValueRef = useRef(value)
  const baseRef = useRef(value.config)

  schemaRef.current = schema
  onChangeRef.current = onChange

  /** Сбрасывает форму, когда внешнее значение изменилось по содержанию. */
  useEffect(() => {
    if (appliedValueRef.current === value) {
      return
    }
    baseRef.current = value.config
    if (editorValuesEqual(appliedValueRef.current, value)) {
      appliedValueRef.current = value
      return
    }
    appliedValueRef.current = value
    form.reset(formValuesFromEditorValue(schemaRef.current, value))
  }, [form, value])

  /** Показывает ошибку разбора сразу, если форма открыта в режиме TOML. */
  useEffect(() => {
    if (value.mode === 'raw') {
      void form.trigger('rawText')
    }
  }, [form, value])

  /**
   * Передаёт изменения значения наружу без подписки родителя на поля.
   * В режиме TOML сборка идёт с задержкой: иначе на каждый символ заново
   * разбирается весь текст. В обычном режиме значение отдаётся сразу — по нему
   * интерфейс замечает изменения и предлагает сохранить настройки.
   */
  useEffect(() => {
    if (onChange === undefined) {
      return undefined
    }

    let timer: number | undefined

    /** Собирает значение редактора из текущих значений формы и отдаёт его наружу. */
    const emitChange = (): void => {
      timer = undefined
      onChangeRef.current?.(
        editorValueFromFormValues(
          schemaRef.current,
          form.getValues(),
          baseRef.current,
        ),
      )
    }

    const subscription = form.watch(() => {
      if (form.getValues('mode') !== 'raw') {
        if (timer !== undefined) {
          window.clearTimeout(timer)
          timer = undefined
        }
        emitChange()
        return
      }

      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
      timer = window.setTimeout(emitChange, CHANGE_DEBOUNCE_MS)
    })

    return () => {
      subscription.unsubscribe()

      if (timer !== undefined) {
        window.clearTimeout(timer)
        emitChange()
      }
    }
  }, [form, onChange])

  /** Валидирует форму и передаёт значение редактора в обработчик. */
  const submit = useCallback(
    (onValid: (value: AgentConfigEditorValue) => void) =>
      form.handleSubmit((values) => {
        onValid(
          editorValueFromFormValues(schemaRef.current, values, baseRef.current),
        )
      }),
    [form],
  )

  /** Возвращает актуальное значение формы в формате редактора. */
  const readValue = useCallback(
    () =>
      editorValueFromFormValues(
        schemaRef.current,
        form.getValues(),
        baseRef.current,
      ),
    [form],
  )

  /** Заменяет значение формы и базовый документ, например при разборе TOML. */
  const replaceValue = useCallback(
    (next: AgentConfigEditorValue): void => {
      baseRef.current = next.config
      form.reset(formValuesFromEditorValue(schemaRef.current, next))
    },
    [form],
  )

  /** Возвращает исходный документ с ключами, которых нет в схеме. */
  const readBaseDocument = useCallback(
    (): AgentConfigDocument => baseRef.current,
    [],
  )

  /** Сбрасывает форму к последнему внешнему значению. */
  const resetForm = useCallback((): void => {
    const externalValue = appliedValueRef.current
    baseRef.current = externalValue.config
    form.reset(formValuesFromEditorValue(schemaRef.current, externalValue))
  }, [form])

  return {
    form,
    submit,
    readValue,
    replaceValue,
    readBaseDocument,
    resetForm,
  }
}
