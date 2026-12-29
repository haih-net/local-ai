import { ChevronDown, ChevronUp } from 'lucide-react'
import type React from 'react'
import { useCallback, useState } from 'react'

import { Button } from '../Button'

import type { ExpandableTextProps } from './interfaces'
import {
  ExpandableTextContentStyled,
  ExpandableTextOpenStyled,
  ExpandableTextStyled,
} from './index.styles'

/** Показывает длинный текст целиком по запросу пользователя. */
export const ExpandableText: React.FC<ExpandableTextProps> = ({
  text,
  limit = 360,
  tone = 'default',
  onOpen,
}) => {
  const [expanded, setExpanded] = useState(false)
  const isLong = text.length > limit
  const visibleText = expanded || !isLong ? text : `${text.slice(0, limit)}…`

  /** Переключает показ полного текста. */
  const handleToggle = useCallback((): void => {
    setExpanded((value) => !value)
  }, [])

  return (
    <ExpandableTextStyled>
      {onOpen === undefined ? (
        <ExpandableTextContentStyled data-tone={tone}>
          {visibleText}
        </ExpandableTextContentStyled>
      ) : (
        <ExpandableTextOpenStyled
          data-tone={tone}
          onClick={onOpen}
          type="button"
        >
          {visibleText}
        </ExpandableTextOpenStyled>
      )}
      {isLong ? (
        <Button
          aria-expanded={expanded}
          aria-label={expanded ? 'Свернуть' : 'Показать полностью'}
          icon={
            expanded ? (
              <ChevronUp aria-hidden="true" />
            ) : (
              <ChevronDown aria-hidden="true" />
            )
          }
          onPress={handleToggle}
          size="small"
          variant="ghost"
        />
      ) : null}
    </ExpandableTextStyled>
  )
}
