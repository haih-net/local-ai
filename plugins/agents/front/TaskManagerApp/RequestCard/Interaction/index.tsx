import type React from 'react'
import { useCallback, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'

import { Button } from '@local-ai/ui-kit'

import { formatJsonValue } from '../../../api/payload'
import { ACTIVITY_STATUS_LABELS } from '../../status'
import { TaskManagerRequestCardText } from '../Text'
import type { TaskManagerRequestCardInteractionProps } from '../interfaces'
import {
  TaskManagerRequestCardInteractionActionsStyled,
  TaskManagerRequestCardInteractionFieldStyled,
  TaskManagerRequestCardInteractionFormStyled,
  TaskManagerRequestCardInteractionHeaderStyled,
  TaskManagerRequestCardInteractionInputStyled,
  TaskManagerRequestCardInteractionLabelStyled,
  TaskManagerRequestCardInteractionStatusStyled,
  TaskManagerRequestCardInteractionStyled,
  TaskManagerRequestCardInteractionTitleStyled,
} from './index.styles'

/** Показывает запрошенное действие и его основание, передавая решение в runtime. */
export const TaskManagerRequestCardInteraction: React.FC<
  TaskManagerRequestCardInteractionProps
> = ({ interaction, onRespond, pending }) => {
  const [input, setInput] = useState('')
  const kind = interaction.interactionKind ?? 'approval'
  const isWaiting = interaction.status === 'waiting'

  /** Разрешает запрошенное агентом действие. */
  const handleApprove = useCallback((): void => {
    onRespond(interaction.id, { approved: true })
  }, [interaction.id, onRespond])

  /** Отклоняет запрошенное агентом действие. */
  const handleDecline = useCallback((): void => {
    onRespond(interaction.id, { approved: false })
  }, [interaction.id, onRespond])

  /** Обновляет текст ответа на вопрос агента. */
  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setInput(event.target.value)
    },
    [],
  )

  /** Передаёт текстовый ответ на вопрос агента. */
  const handleSubmitInput = useCallback(
    (event: FormEvent<HTMLFormElement>): void => {
      event.preventDefault()

      const answer = input.trim()

      if (answer.length === 0 || pending) {
        return
      }

      onRespond(interaction.id, { input: answer })
      setInput('')
    },
    [input, interaction.id, onRespond, pending],
  )

  return (
    <TaskManagerRequestCardInteractionStyled
      data-kind={kind}
      data-status={interaction.status}
    >
      <TaskManagerRequestCardInteractionHeaderStyled>
        <TaskManagerRequestCardInteractionTitleStyled>
          {interaction.title}
        </TaskManagerRequestCardInteractionTitleStyled>
        <TaskManagerRequestCardInteractionStatusStyled>
          {ACTIVITY_STATUS_LABELS[interaction.status]}
        </TaskManagerRequestCardInteractionStatusStyled>
      </TaskManagerRequestCardInteractionHeaderStyled>
      {interaction.text.length > 0 ? (
        <TaskManagerRequestCardInteractionFieldStyled>
          <TaskManagerRequestCardInteractionLabelStyled>
            {kind === 'input' ? 'Вопрос агента' : 'Запрошенное действие'}
          </TaskManagerRequestCardInteractionLabelStyled>
          <TaskManagerRequestCardText text={interaction.text} />
        </TaskManagerRequestCardInteractionFieldStyled>
      ) : null}
      {interaction.input === undefined ? null : (
        <TaskManagerRequestCardInteractionFieldStyled>
          <TaskManagerRequestCardInteractionLabelStyled>
            Основание
          </TaskManagerRequestCardInteractionLabelStyled>
          <TaskManagerRequestCardText
            text={formatJsonValue(interaction.input)}
          />
        </TaskManagerRequestCardInteractionFieldStyled>
      )}
      {!isWaiting ? null : kind === 'input' ? (
        <TaskManagerRequestCardInteractionFormStyled
          onSubmit={handleSubmitInput}
        >
          <TaskManagerRequestCardInteractionInputStyled
            aria-label="Ответ агенту"
            disabled={pending}
            onChange={handleInputChange}
            placeholder="Ответ агенту"
            rows={2}
            value={input}
          />
          <Button
            isDisabled={pending || input.trim().length === 0}
            type="submit"
            variant="primary"
          >
            Ответить
          </Button>
        </TaskManagerRequestCardInteractionFormStyled>
      ) : (
        <TaskManagerRequestCardInteractionActionsStyled>
          <Button
            isDisabled={pending}
            onPress={handleApprove}
            variant="primary"
          >
            Разрешить
          </Button>
          <Button isDisabled={pending} onPress={handleDecline} variant="danger">
            Отклонить
          </Button>
        </TaskManagerRequestCardInteractionActionsStyled>
      )}
    </TaskManagerRequestCardInteractionStyled>
  )
}
