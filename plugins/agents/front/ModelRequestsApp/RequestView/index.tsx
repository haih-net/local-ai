import type React from 'react'
import { useCallback, useMemo, useState } from 'react'

import { Markdown, Tabs } from '@local-ai/ui-kit'
import type { TabsItem } from '@local-ai/ui-kit'

import { formatInferenceRequestBody } from '../format'
import { formatModelRequestMarkdown } from '../requestMarkdown'
import type {
  ModelRequestsAppRequestViewMode,
  ModelRequestsAppRequestViewProps,
} from './interfaces'
import {
  ModelRequestsAppRequestViewRawStyled,
  ModelRequestsAppRequestViewReadableStyled,
  ModelRequestsAppRequestViewStyled,
} from './index.styles'

/** Показывает тело запроса к модели в читабельном Markdown или сыром JSON. */
export const ModelRequestsAppRequestView: React.FC<
  ModelRequestsAppRequestViewProps
> = ({ body, defaultMode = 'readable' }) => {
  const [mode, setMode] = useState<ModelRequestsAppRequestViewMode>(defaultMode)
  const markdown = useMemo(() => formatModelRequestMarkdown(body), [body])
  const raw = useMemo(() => formatInferenceRequestBody(body), [body])

  /** Переключает вид тела запроса между читабельным и сырым. */
  const handleSelect = useCallback((id: string): void => {
    setMode(id === 'raw' ? 'raw' : 'readable')
  }, [])

  const items: TabsItem[] = [
    {
      id: 'readable',
      label: 'Читабельно',
      content: (
        <ModelRequestsAppRequestViewReadableStyled>
          <Markdown>{markdown}</Markdown>
        </ModelRequestsAppRequestViewReadableStyled>
      ),
    },
    {
      id: 'raw',
      label: 'Сырой JSON',
      content: (
        <ModelRequestsAppRequestViewRawStyled>
          {raw}
        </ModelRequestsAppRequestViewRawStyled>
      ),
    },
  ]

  return (
    <ModelRequestsAppRequestViewStyled>
      <Tabs
        items={items}
        label="Вид запроса к модели"
        onSelect={handleSelect}
        selectedId={mode}
      />
    </ModelRequestsAppRequestViewStyled>
  )
}
