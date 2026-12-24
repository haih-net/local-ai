import type React from 'react'
import { useCallback, useId, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'

import { Button } from '@local-ai/ui-kit'

import { isActiveActivityStatus } from '../../../activity/activityModel'
import type { TaskManagerRequestCardActionsProps } from '../interfaces'
import {
  TaskManagerRequestCardActionsFormStyled,
  TaskManagerRequestCardActionsInputStyled,
  TaskManagerRequestCardActionsLabelStyled,
  TaskManagerRequestCardActionsRowStyled,
  TaskManagerRequestCardActionsStyled,
} from './index.styles'

/** Показывает отмену активного запроса или поле продолжения завершённого. */
export const TaskManagerRequestCardActions: React.FC<
  TaskManagerRequestCardActionsProps
> = ({ onCancel, onContinue, onSendMessage, pending, request }) => {
  const [text, setText] = useState('')
  const inputId = useId()
  const isActive = isActiveActivityStatus(request.status)
  const isTask = request.source === 'task'
  const canSendMessage =
    request.source === 'message' && request.providerId !== undefined

  /** Запоминает текст продолжения задачи или нового сообщения. */
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setText(event.target.value)
    },
    [],
  )

  /** Отправляет продолжение задачи или новое сообщение в runtime. */
  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>): void => {
      event.preventDefault()

      const value = text.trim()

      if (value.length === 0 || pending) {
        return
      }

      if (isTask) {
        onContinue(value)
      } else {
        onSendMessage(value)
      }
      setText('')
    },
    [isTask, onContinue, onSendMessage, pending, text],
  )

  /** Передаёт команду отмены активного запроса. */
  const handleCancel = useCallback((): void => {
    onCancel()
  }, [onCancel])

  if (isActive) {
    return (
      <TaskManagerRequestCardActionsStyled>
        <div>
          <Button isDisabled={pending} onPress={handleCancel} variant="danger">
            {pending ? 'Отмена…' : 'Отменить'}
          </Button>
        </div>
      </TaskManagerRequestCardActionsStyled>
    )
  }

  if (!isTask && !canSendMessage) {
    return null
  }

  return (
    <TaskManagerRequestCardActionsStyled>
      <TaskManagerRequestCardActionsFormStyled onSubmit={handleSubmit}>
        <TaskManagerRequestCardActionsLabelStyled htmlFor={inputId}>
          {isTask ? 'Продолжить задачу' : 'Новое сообщение'}
        </TaskManagerRequestCardActionsLabelStyled>
        <TaskManagerRequestCardActionsRowStyled>
          <TaskManagerRequestCardActionsInputStyled
            disabled={pending}
            id={inputId}
            onChange={handleChange}
            placeholder={
              isTask
                ? 'Следующее сообщение задаче…'
                : 'Сообщение в тот же тред…'
            }
            rows={2}
            value={text}
          />
          <Button
            isDisabled={pending || text.trim().length === 0}
            type="submit"
            variant="primary"
          >
            {isTask ? 'Продолжить' : 'Отправить'}
          </Button>
        </TaskManagerRequestCardActionsRowStyled>
      </TaskManagerRequestCardActionsFormStyled>
    </TaskManagerRequestCardActionsStyled>
  )
}
