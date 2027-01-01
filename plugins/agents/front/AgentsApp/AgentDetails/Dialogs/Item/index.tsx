import type React from 'react'
import { useCallback } from 'react'

import { ExpandableText } from '@local-ai/ui-kit'

import type { AgentDialogSummary } from '../../../../api/contracts'
import type { AgentsAppAgentDetailsDialogsItemProps } from '../../../interfaces'
import {
  AgentsAppAgentDetailsDialogsItemContentStyled,
  AgentsAppAgentDetailsDialogsItemDateStyled,
  AgentsAppAgentDetailsDialogsItemStyled,
  AgentsAppAgentDetailsDialogsItemTitleStyled,
} from './index.styles'

/** Сколько символов превью показывать в списке до раскрытия. */
const PREVIEW_LIMIT = 200

/** Форматтер даты обновления диалога: создаётся один раз на модуль. */
const DIALOG_DATE_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Форматирует дату обновления диалога для строки списка. */
const formatDialogDate = (iso: string): string => {
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return DIALOG_DATE_FORMATTER.format(date)
}

/** Возвращает название диалога, если оно задано. */
const dialogTitle = (dialog: AgentDialogSummary): string =>
  dialog.title?.trim() ?? ''

/** Возвращает текст диалога для списка: превью переписки или название. */
const dialogText = (dialog: AgentDialogSummary): string => {
  const preview = dialog.preview.trim()

  if (preview.length > 0) {
    return preview
  }
  const title = dialogTitle(dialog)

  return title.length > 0 ? title : 'Диалог без названия'
}

/** Показывает один диалог агента с названием, раскрываемым превью и датой. */
export const AgentsAppAgentDetailsDialogsItem: React.FC<
  AgentsAppAgentDetailsDialogsItemProps
> = ({ dialog, onOpen }) => {
  const title = dialogTitle(dialog)
  const text = dialogText(dialog)
  const heading = title.length > 0 && dialog.preview.trim().length > 0

  /** Открывает выбранный диалог агента. */
  const handleOpen = useCallback((): void => {
    onOpen(dialog.id)
  }, [dialog.id, onOpen])

  return (
    <AgentsAppAgentDetailsDialogsItemStyled>
      <AgentsAppAgentDetailsDialogsItemContentStyled>
        {heading ? (
          <AgentsAppAgentDetailsDialogsItemTitleStyled>
            {title}
          </AgentsAppAgentDetailsDialogsItemTitleStyled>
        ) : null}
        <ExpandableText
          limit={PREVIEW_LIMIT}
          onOpen={handleOpen}
          text={text}
          tone={heading ? 'muted' : 'default'}
        />
      </AgentsAppAgentDetailsDialogsItemContentStyled>
      <AgentsAppAgentDetailsDialogsItemDateStyled dateTime={dialog.updatedAt}>
        {formatDialogDate(dialog.updatedAt)}
      </AgentsAppAgentDetailsDialogsItemDateStyled>
    </AgentsAppAgentDetailsDialogsItemStyled>
  )
}
