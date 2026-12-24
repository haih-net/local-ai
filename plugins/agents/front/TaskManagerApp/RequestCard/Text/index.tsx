import type React from 'react'
import { useCallback, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { TaskManagerRequestCardTextProps } from './interfaces'
import {
  TaskManagerRequestCardTextContentStyled,
  TaskManagerRequestCardTextStyled,
} from './index.styles'

/** Показывает длинный текст целиком по запросу пользователя. */
export const TaskManagerRequestCardText: React.FC<
  TaskManagerRequestCardTextProps
> = ({ limit = 360, text }) => {
  const [expanded, setExpanded] = useState(false)
  const isLong = text.length > limit
  const visibleText = expanded || !isLong ? text : `${text.slice(0, limit)}…`

  /** Переключает показ полного текста подробностей. */
  const handleToggle = useCallback((): void => {
    setExpanded((value) => !value)
  }, [])

  return (
    <TaskManagerRequestCardTextStyled>
      <TaskManagerRequestCardTextContentStyled>
        {visibleText}
      </TaskManagerRequestCardTextContentStyled>
      {isLong ? (
        <Button
          aria-expanded={expanded}
          onPress={handleToggle}
          size="small"
          variant="ghost"
        >
          {expanded ? 'Свернуть' : 'Показать полностью'}
        </Button>
      ) : null}
    </TaskManagerRequestCardTextStyled>
  )
}
