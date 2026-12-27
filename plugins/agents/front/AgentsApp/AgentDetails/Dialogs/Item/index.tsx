import type React from 'react'
import { useCallback } from 'react'

import type { AgentDialogSummary } from '../../../../api/contracts'
import type { AgentsAppAgentDetailsDialogsItemProps } from '../../../interfaces'
import {
  AgentsAppAgentDetailsDialogsItemDateStyled,
  AgentsAppAgentDetailsDialogsItemPreviewStyled,
  AgentsAppAgentDetailsDialogsItemStyled,
  AgentsAppAgentDetailsDialogsItemTextStyled,
  AgentsAppAgentDetailsDialogsItemTitleStyled,
} from './index.styles'

/** Форматирует дату обновления диалога для строки списка. */
const formatDialogDate = (iso: string): string => {
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/** Возвращает название диалога, а при его отсутствии — превью переписки. */
const dialogTitle = (dialog: AgentDialogSummary): string => {
  const title = dialog.title?.trim()

  if (title !== undefined && title.length > 0) {
    return title
  }
  const preview = dialog.preview.trim()

  return preview.length > 0 ? preview : 'Диалог без названия'
}

/** Возвращает превью диалога, если оно дополняет название. */
const dialogPreview = (dialog: AgentDialogSummary): string | undefined => {
  const title = dialog.title?.trim()
  const preview = dialog.preview.trim()

  if (
    title === undefined ||
    title.length === 0 ||
    preview.length === 0 ||
    preview === title
  ) {
    return undefined
  }

  return preview
}

/** Показывает один диалог агента с названием, превью и датой обновления. */
export const AgentsAppAgentDetailsDialogsItem: React.FC<
  AgentsAppAgentDetailsDialogsItemProps
> = ({ dialog, onOpen }) => {
  const preview = dialogPreview(dialog)

  /** Открывает выбранный диалог агента. */
  const handleOpen = useCallback((): void => {
    onOpen(dialog.id)
  }, [dialog.id, onOpen])

  return (
    <AgentsAppAgentDetailsDialogsItemStyled onClick={handleOpen} type="button">
      <AgentsAppAgentDetailsDialogsItemTextStyled>
        <AgentsAppAgentDetailsDialogsItemTitleStyled>
          {dialogTitle(dialog)}
        </AgentsAppAgentDetailsDialogsItemTitleStyled>
        {preview === undefined ? null : (
          <AgentsAppAgentDetailsDialogsItemPreviewStyled>
            {preview}
          </AgentsAppAgentDetailsDialogsItemPreviewStyled>
        )}
      </AgentsAppAgentDetailsDialogsItemTextStyled>
      <AgentsAppAgentDetailsDialogsItemDateStyled dateTime={dialog.updatedAt}>
        {formatDialogDate(dialog.updatedAt)}
      </AgentsAppAgentDetailsDialogsItemDateStyled>
    </AgentsAppAgentDetailsDialogsItemStyled>
  )
}
