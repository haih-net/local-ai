import type React from 'react'

import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'

import { useAgentDialogInferenceRequests } from './hooks/useAgentDialogInferenceRequests'
import { ModelRequestsAppView } from './View'

/** Окно «Запросы к модели»: загружает запросы диалога по параметрам окна. */
export const ModelRequestsApp: React.FC<SystemAppComponentProps> = ({
  params,
}) => {
  const rawAgentId = params?.agentId?.trim()
  const rawDialogId = params?.sessionId?.trim()
  const agentId =
    rawAgentId !== undefined && rawAgentId.length > 0 ? rawAgentId : undefined

  const dialogId =
    rawDialogId !== undefined && rawDialogId.length > 0
      ? rawDialogId
      : undefined

  const { state, retry } = useAgentDialogInferenceRequests(agentId, dialogId)

  return (
    <ModelRequestsAppView
      agentId={agentId}
      dialogId={dialogId}
      onRetry={retry}
      state={state}
    />
  )
}
