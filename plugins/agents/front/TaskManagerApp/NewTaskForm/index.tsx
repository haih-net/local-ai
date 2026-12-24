import type React from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { TaskManagerNewTaskFormProps } from '../interfaces'
import {
  TaskManagerNewTaskFormActionsStyled,
  TaskManagerNewTaskFormErrorStyled,
  TaskManagerNewTaskFormFieldStyled,
  TaskManagerNewTaskFormFieldsStyled,
  TaskManagerNewTaskFormHintStyled,
  TaskManagerNewTaskFormInputStyled,
  TaskManagerNewTaskFormLabelStyled,
  TaskManagerNewTaskFormSelectStyled,
  TaskManagerNewTaskFormStyled,
  TaskManagerNewTaskFormTextareaStyled,
} from './index.styles'

/** Создаёт сохраняемую задачу через runtime и показывает понятные ошибки формы. */
export const TaskManagerNewTaskForm: React.FC<TaskManagerNewTaskFormProps> = ({
  agents,
  error: directoryError,
  onCreate,
}) => {
  const [agentId, setAgentId] = useState('')
  const [title, setTitle] = useState('')
  const [prompt, setPrompt] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const mountedRef = useRef(true)
  const pendingRef = useRef(false)
  const agentFieldId = useId()
  const titleFieldId = useId()
  const promptFieldId = useId()

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    setAgentId((current) =>
      agents.some((agent) => agent.id === current)
        ? current
        : (agents[0]?.id ?? ''),
    )
  }, [agents])

  /** Запоминает выбранного агента для новой задачи. */
  const handleAgentChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      setAgentId(event.target.value)
    },
    [],
  )

  /** Запоминает название новой задачи. */
  const handleTitleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setTitle(event.target.value)
    },
    [],
  )

  /** Запоминает текст новой задачи. */
  const handlePromptChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setPrompt(event.target.value)
    },
    [],
  )

  /** Отправляет задачу runtime и очищает форму после успешного создания. */
  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>): void => {
      event.preventDefault()

      const text = prompt.trim()

      if (pendingRef.current || text.length === 0 || agentId.length === 0) {
        return
      }

      const trimmedTitle = title.trim()

      pendingRef.current = true
      setPending(true)
      setError(undefined)

      void onCreate({
        providerId: agentId,
        prompt: text,
        ...(trimmedTitle.length === 0 ? {} : { title: trimmedTitle }),
      })
        .then(() => {
          if (!mountedRef.current) {
            return
          }
          setPrompt('')
          setTitle('')
        })
        .catch((reason: unknown) => {
          if (!mountedRef.current) {
            return
          }
          setError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось создать задачу',
          )
        })
        .finally(() => {
          pendingRef.current = false
          if (mountedRef.current) {
            setPending(false)
          }
        })
    },
    [agentId, onCreate, prompt, title],
  )

  if (agents.length === 0) {
    return (
      <TaskManagerNewTaskFormStyled aria-label="Новая задача">
        {directoryError === undefined ? (
          <TaskManagerNewTaskFormHintStyled>
            Чтобы поставить задачу, сначала создайте агента в приложении
            «Агенты».
          </TaskManagerNewTaskFormHintStyled>
        ) : (
          <TaskManagerNewTaskFormErrorStyled role="alert">
            {`Не удалось загрузить список агентов: ${directoryError}`}
          </TaskManagerNewTaskFormErrorStyled>
        )}
      </TaskManagerNewTaskFormStyled>
    )
  }

  return (
    <TaskManagerNewTaskFormStyled
      aria-label="Новая задача"
      onSubmit={handleSubmit}
    >
      <TaskManagerNewTaskFormFieldsStyled>
        <TaskManagerNewTaskFormFieldStyled>
          <TaskManagerNewTaskFormLabelStyled htmlFor={agentFieldId}>
            Агент
          </TaskManagerNewTaskFormLabelStyled>
          <TaskManagerNewTaskFormSelectStyled
            disabled={pending}
            id={agentFieldId}
            onChange={handleAgentChange}
            value={agentId}
          >
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </TaskManagerNewTaskFormSelectStyled>
        </TaskManagerNewTaskFormFieldStyled>
        <TaskManagerNewTaskFormFieldStyled>
          <TaskManagerNewTaskFormLabelStyled htmlFor={titleFieldId}>
            Название
          </TaskManagerNewTaskFormLabelStyled>
          <TaskManagerNewTaskFormInputStyled
            disabled={pending}
            id={titleFieldId}
            onChange={handleTitleChange}
            placeholder="Необязательно"
            type="text"
            value={title}
          />
        </TaskManagerNewTaskFormFieldStyled>
      </TaskManagerNewTaskFormFieldsStyled>
      <TaskManagerNewTaskFormFieldStyled>
        <TaskManagerNewTaskFormLabelStyled htmlFor={promptFieldId}>
          Текст задачи
        </TaskManagerNewTaskFormLabelStyled>
        <TaskManagerNewTaskFormTextareaStyled
          disabled={pending}
          id={promptFieldId}
          onChange={handlePromptChange}
          placeholder="Что должен сделать агент"
          rows={3}
          value={prompt}
        />
      </TaskManagerNewTaskFormFieldStyled>
      {error === undefined ? null : (
        <TaskManagerNewTaskFormErrorStyled role="alert">
          {error}
        </TaskManagerNewTaskFormErrorStyled>
      )}
      <TaskManagerNewTaskFormActionsStyled>
        <Button
          isDisabled={pending || prompt.trim().length === 0}
          type="submit"
          variant="primary"
        >
          {pending ? 'Создание…' : 'Создать задачу'}
        </Button>
      </TaskManagerNewTaskFormActionsStyled>
    </TaskManagerNewTaskFormStyled>
  )
}
