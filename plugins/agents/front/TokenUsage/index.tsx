import type React from 'react'
import type { KeyboardEvent } from 'react'
import { useCallback, useId, useState } from 'react'

import type { TokenUsageDetails } from '../usage'
import {
  buildContextUsageDetails,
  buildTurnUsageDetails,
  formatContextUsage,
  formatTurnUsage,
} from '../usage'
import type { TokenUsageContent, TokenUsageProps } from './interfaces'
import {
  TokenUsageLabelStyled,
  TokenUsageStyled,
  TokenUsageTooltipNoteStyled,
  TokenUsageTooltipRowStyled,
  TokenUsageTooltipRowsStyled,
  TokenUsageTooltipStyled,
  TokenUsageTooltipTermStyled,
  TokenUsageTooltipTitleStyled,
  TokenUsageTooltipValueStyled,
  TokenUsageValueStyled,
} from './index.styles'

/** Описание блока: подпись, компактная строка и подробности для тултипа. */
interface TokenUsageDescription {
  readonly label: string
  readonly summary: string
  readonly details: TokenUsageDetails
}

/** Строит подпись, компактную строку и подробности тултипа для переданных данных. */
const describeContent = (
  content: TokenUsageContent,
  labelOverride?: string,
): TokenUsageDescription => {
  const description =
    content.kind === 'context'
      ? {
          label: 'Контекст',
          summary: formatContextUsage(content.context),
          details: buildContextUsageDetails(content.context),
        }
      : {
          label: 'Расход хода',
          summary: formatTurnUsage(content.usage),
          details: buildTurnUsageDetails(content.usage),
        }

  return labelOverride === undefined
    ? description
    : { ...description, label: labelOverride }
}

/** Показывает компактный расход токенов и раскрывает подробности по наведению или фокусу. */
export const TokenUsage: React.FC<TokenUsageProps> = ({ content, label }) => {
  const [isOpen, setIsOpen] = useState(false)
  const tooltipId = useId()

  /** Открывает тултип при наведении указателя или получении фокуса. */
  const handleOpen = useCallback((): void => {
    setIsOpen(true)
  }, [])

  /** Закрывает тултип при уходе указателя или потере фокуса. */
  const handleClose = useCallback((): void => {
    setIsOpen(false)
  }, [])

  /** Закрывает тултип клавишей Escape, не перехватывая остальные клавиши. */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    },
    [],
  )

  if (content === undefined) {
    return null
  }

  const { label: title, summary, details } = describeContent(content, label)

  return (
    <TokenUsageStyled>
      <TokenUsageLabelStyled>{title}</TokenUsageLabelStyled>
      <TokenUsageValueStyled
        aria-describedby={isOpen ? tooltipId : undefined}
        onBlur={handleClose}
        onFocus={handleOpen}
        onKeyDown={handleKeyDown}
        onMouseEnter={handleOpen}
        onMouseLeave={handleClose}
        tabIndex={0}
      >
        {summary}
        {isOpen ? (
          <TokenUsageTooltipStyled id={tooltipId} role="tooltip">
            <TokenUsageTooltipTitleStyled>{title}</TokenUsageTooltipTitleStyled>
            <TokenUsageTooltipRowsStyled>
              {details.rows.map((row) => (
                <TokenUsageTooltipRowStyled key={row.id}>
                  <TokenUsageTooltipTermStyled>
                    {row.label}
                  </TokenUsageTooltipTermStyled>
                  <TokenUsageTooltipValueStyled>
                    {row.value}
                  </TokenUsageTooltipValueStyled>
                </TokenUsageTooltipRowStyled>
              ))}
            </TokenUsageTooltipRowsStyled>
            {details.note !== undefined ? (
              <TokenUsageTooltipNoteStyled>
                {details.note}
              </TokenUsageTooltipNoteStyled>
            ) : null}
          </TokenUsageTooltipStyled>
        ) : null}
      </TokenUsageValueStyled>
    </TokenUsageStyled>
  )
}
