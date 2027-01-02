import type React from 'react'
import { useCallback } from 'react'

import { ExpandableText } from '@local-ai/ui-kit'

import type { AgentDialogSummary } from '../api/contracts'
import { formatFullTokenCount } from '../usage'
import type { AgentDialogRowProps } from './interfaces'
import {
  AgentDialogRowAgentStyled,
  AgentDialogRowContentStyled,
  AgentDialogRowDateStyled,
  AgentDialogRowMetaStyled,
  AgentDialogRowStyled,
  AgentDialogRowTitleStyled,
  AgentDialogRowTokensStyled,
} from './index.styles'

/** Сколько символов превью показывать в строке до раскрытия. */
const PREVIEW_LIMIT = 200

/** Форматтер дат диалога: создаётся один раз на модуль. */
const DIALOG_DATE_FORMATTER = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Форматирует дату диалога для строки списка. */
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

/** Возвращает текст строки: первое сообщение диалога, его название или заглушку. */
const dialogText = (dialog: AgentDialogSummary): string => {
  const preview = dialog.preview.trim()

  if (preview.length > 0) {
    return preview
  }
  const title = dialogTitle(dialog)

  return title.length > 0 ? title : 'Диалог без названия'
}

/**
 * Показывает строку диалога агента или треда списка: название, раскрываемое до 200
 * символов превью и метаданные (дата обновления, по флагам — имя агента, дата
 * создания и расход токенов). Общий компонент для окон «Агенты» и «Треды».
 */
export const AgentDialogRow: React.FC<AgentDialogRowProps> = ({
  dialog,
  onOpen,
  agentName,
  showCreatedAt = false,
  showTokens = false,
}) => {
  const title = dialogTitle(dialog)
  const text = dialogText(dialog)
  const heading = title.length > 0 && dialog.preview.trim().length > 0
  const agentLabel = agentName?.trim() ?? ''

  /** Открывает диалог по нажатию на его текст. */
  const handleOpen = useCallback((): void => {
    onOpen(dialog)
  }, [dialog, onOpen])

  return (
    <AgentDialogRowStyled>
      <AgentDialogRowContentStyled>
        {heading ? (
          <AgentDialogRowTitleStyled>{title}</AgentDialogRowTitleStyled>
        ) : null}
        <ExpandableText
          limit={PREVIEW_LIMIT}
          onOpen={handleOpen}
          text={text}
          tone={heading ? 'muted' : 'default'}
        />
      </AgentDialogRowContentStyled>
      <AgentDialogRowMetaStyled>
        {agentLabel.length > 0 ? (
          <AgentDialogRowAgentStyled>{agentLabel}</AgentDialogRowAgentStyled>
        ) : null}
        <AgentDialogRowDateStyled dateTime={dialog.updatedAt}>
          {`Обновлён: ${formatDialogDate(dialog.updatedAt)}`}
        </AgentDialogRowDateStyled>
        {showCreatedAt ? (
          <AgentDialogRowDateStyled dateTime={dialog.createdAt}>
            {`Создан: ${formatDialogDate(dialog.createdAt)}`}
          </AgentDialogRowDateStyled>
        ) : null}
        {showTokens ? (
          <AgentDialogRowTokensStyled>
            {`Токены: ${formatFullTokenCount(dialog.tokensUsed)}`}
          </AgentDialogRowTokensStyled>
        ) : null}
      </AgentDialogRowMetaStyled>
    </AgentDialogRowStyled>
  )
}
