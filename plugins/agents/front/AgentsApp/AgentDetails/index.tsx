import { Settings } from 'lucide-react'
import type React from 'react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentsAppAgentDetailsProps } from '../interfaces'
import { AgentsAppAgentDetailsDialogs } from './Dialogs'
import { AgentsAppAgentDetailsSettings } from './Settings'
import {
  AgentsAppAgentDetailsHeaderStyled,
  AgentsAppAgentDetailsNameStyled,
  AgentsAppAgentDetailsStyled,
} from './index.styles'

/** Отображает выбранного агента: диалоги и настройки, переключаемые шестерёнкой. */
export const AgentsAppAgentDetails: React.FC<AgentsAppAgentDetailsProps> = ({
  agent,
  dialogsState,
  onOpenDialog,
  onNewDialog,
  onRetryDialogs,
  onOpenConfig,
  onEdit,
  onDelete,
  onChangeSettings,
}) => {
  const [showSettings, setShowSettings] = useState(false)

  /** Возвращает к диалогам при выборе другого агента. */
  useEffect(() => {
    setShowSettings(false)
  }, [agent.id])

  /** Переключает вид карточки между диалогами и настройками. */
  const handleToggleSettings = useCallback((): void => {
    setShowSettings((value) => !value)
  }, [])

  /** Закрывает настройки и возвращает карточку к диалогам. */
  const handleCloseSettings = useCallback((): void => {
    setShowSettings(false)
  }, [])

  return (
    <AgentsAppAgentDetailsStyled>
      <AgentsAppAgentDetailsHeaderStyled>
        <AgentsAppAgentDetailsNameStyled>
          {agent.name}
        </AgentsAppAgentDetailsNameStyled>
        <Button
          aria-expanded={showSettings}
          aria-label="Настройки агента"
          icon={<Settings aria-hidden="true" />}
          onPress={handleToggleSettings}
          size="small"
          variant={showSettings ? 'primary' : 'default'}
        />
      </AgentsAppAgentDetailsHeaderStyled>
      {showSettings ? (
        <AgentsAppAgentDetailsSettings
          agent={agent}
          onChangeSettings={onChangeSettings}
          onCloseSettings={handleCloseSettings}
          onDelete={onDelete}
          onEdit={onEdit}
          onOpenConfig={onOpenConfig}
        />
      ) : (
        <AgentsAppAgentDetailsDialogs
          dialogsState={dialogsState}
          onNewDialog={onNewDialog}
          onOpenDialog={onOpenDialog}
          onRetry={onRetryDialogs}
        />
      )}
    </AgentsAppAgentDetailsStyled>
  )
}
