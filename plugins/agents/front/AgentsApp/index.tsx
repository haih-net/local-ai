import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { SystemAppComponentProps } from '@local-ai/plugin-contracts/front'
import {
  AGENT_LIST_CHANGED_EVENT,
  openSystemApp,
} from '@local-ai/plugin-contracts/front'
import { Button } from '@local-ai/ui-kit'

import { AgentQuickSettings } from '../AgentQuickSettings'
import { AgentWizard } from '../AgentWizard'
import { deleteAgent, fetchAgents, updateAgent } from '../api/agents'
import { createClientId } from '../api/clientId'
import { createDefaultAgent } from '../api/defaultAgent'
import type { AgentConfigDocument, AgentSummary } from '../api/contracts'
import { AgentsAppAgentDetails } from './AgentDetails'
import { AgentsAppAgentList } from './AgentList'
import { AgentsAppConfirmDialog } from './ConfirmDialog'
import { useSnackbar } from '../useSnackbar'
import { useAgentDialogs } from './hooks/useAgentDialogs'
import {
  AgentsAppBodyStyled,
  AgentsAppDescriptionStyled,
  AgentsAppEmptyActionsStyled,
  AgentsAppErrorStyled,
  AgentsAppHeaderStyled,
  AgentsAppMainStyled,
  AgentsAppStatusStyled,
  AgentsAppStyled,
  AgentsAppTitleStyled,
} from './index.styles'

/** Управляет списком агентов, их созданием через мастер и удалением. */
export const AgentsApp: React.FC<SystemAppComponentProps> = ({ params }) => {
  const snackbar = useSnackbar()
  const [agents, setAgents] = useState<readonly AgentSummary[]>()
  const [loadError, setLoadError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [activeAgentId, setActiveAgentId] = useState<string | undefined>(
    params?.agentId,
  )

  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list')
  const [deleteTarget, setDeleteTarget] = useState<AgentSummary>()
  const [isDeleting, setIsDeleting] = useState(false)
  const [isQuickCreating, setIsQuickCreating] = useState(false)
  const quickSettingsRef = useRef<AgentConfigDocument>({})
  const requestRef = useRef(0)
  const mainRef = useRef<HTMLDivElement>(null)

  /** Загружает агентов, игнорируя устаревшие ответы. */
  const load = useCallback((): void => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId

    void fetchAgents()
      .then((loadedAgents) => {
        if (requestRef.current !== requestId) {
          return
        }
        setAgents(loadedAgents)
        setLoadError(undefined)
      })
      .catch((reason: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setLoadError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось загрузить список агентов',
        )
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    window.addEventListener(AGENT_LIST_CHANGED_EVENT, load)
    return () => window.removeEventListener(AGENT_LIST_CHANGED_EVENT, load)
  }, [load])

  const activeAgent =
    agents?.find((agent) => agent.id === activeAgentId) ?? agents?.[0]

  const { state: dialogsState, reload: reloadDialogs } = useAgentDialogs(
    activeAgent?.id,
  )

  /** Показывает выбранного агента с начала правой колонки. */
  useEffect(() => {
    if (mainRef.current !== null) {
      mainRef.current.scrollTop = 0
    }
  }, [activeAgent?.id])

  /** Открывает выбранный диалог агента в окне «ИИ-Агент». */
  const handleOpenDialog = useCallback(
    (dialogId: string): void => {
      if (activeAgent === undefined) {
        return
      }
      openSystemApp('main-agent', {
        agentId: activeAgent.id,
        sessionId: dialogId,
      })
    },
    [activeAgent],
  )

  /** Открывает новый тред с выбранным агентом в окне «ИИ-Агент». */
  const handleNewDialog = useCallback((): void => {
    if (activeAgent === undefined) {
      return
    }
    openSystemApp('main-agent', {
      agentId: activeAgent.id,
      newDialogId: createClientId(),
    })
  }, [activeAgent])

  /** Открывает приложение конфигураций на конфигурации агента. */
  const handleOpenConfig = useCallback((configId: string): void => {
    openSystemApp('agent-configs', { configId })
  }, [])

  /** Выбирает агента для просмотра и закрывает мастер. */
  const handleSelect = useCallback((agentId: string): void => {
    setActiveAgentId(agentId)
    setFormMode('list')
    setActionError(undefined)
  }, [])

  /** Открывает расширенный мастер создания агента. */
  const handleStartCreate = useCallback((): void => {
    setFormMode('create')
    setActionError(undefined)
  }, [])

  /** Открывает мастер редактирования выбранного агента. */
  const handleStartEdit = useCallback((agentId: string): void => {
    setActiveAgentId(agentId)
    setFormMode('edit')
    setActionError(undefined)
  }, [])

  /** Закрывает мастер без сохранения. */
  const handleCancelForm = useCallback((): void => {
    setFormMode('list')
    setActionError(undefined)
  }, [])

  /** Показывает сохранённого агента, сообщает об успехе и возвращает список. */
  const handleSaved = useCallback(
    (agent: AgentSummary): void => {
      snackbar?.addMessage(
        formMode === 'edit' ? 'Агент сохранён' : 'Агент создан',
        { variant: 'success' },
      )
      setActiveAgentId(agent.id)
      setFormMode('list')
      load()
    },
    [formMode, load, snackbar],
  )

  /** Тихо запоминает изменённые главные настройки для быстрого создания. */
  const handleQuickSettingsChange = useCallback(
    (next: AgentConfigDocument): void => {
      quickSettingsRef.current = next
    },
    [],
  )

  /** Создаёт агента с готовой конфигурацией одним действием. */
  const handleQuickCreateDefault = useCallback((): void => {
    setIsQuickCreating(true)
    setActionError(undefined)
    void createDefaultAgent(quickSettingsRef.current)
      .then((agent) => {
        quickSettingsRef.current = {}
        snackbar?.addMessage('Агент создан', { variant: 'success' })
        setActiveAgentId(agent.id)
        load()
      })
      .catch((reason: unknown) => {
        setActionError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось создать агента',
        )
      })
      .finally(() => setIsQuickCreating(false))
  }, [load, snackbar])

  /** Сохраняет индивидуальные настройки агента и сообщает об успехе. */
  const handleChangeSettings = useCallback(
    (agentId: string, settings: AgentConfigDocument): Promise<boolean> => {
      setActionError(undefined)
      return updateAgent(agentId, { settings })
        .then(() => {
          snackbar?.addMessage('Настройки агента сохранены', {
            variant: 'success',
          })
          load()
          return true
        })
        .catch((reason: unknown) => {
          setActionError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось сохранить настройки агента',
          )
          return false
        })
    },
    [load, snackbar],
  )

  /** Открывает подтверждение удаления выбранного агента. */
  const handleRequestDelete = useCallback(
    (agentId: string): void => {
      const target = agents?.find((agent) => agent.id === agentId)
      if (target !== undefined) {
        setDeleteTarget(target)
      }
    },
    [agents],
  )

  /** Закрывает подтверждение удаления без изменений. */
  const handleCancelDelete = useCallback((): void => {
    setDeleteTarget(undefined)
  }, [])

  /** Удаляет агента и обновляет список. */
  const handleConfirmDelete = useCallback(
    (agentId: string): void => {
      setIsDeleting(true)
      setActionError(undefined)
      void deleteAgent(agentId)
        .then(() => {
          if (activeAgentId === agentId) {
            setActiveAgentId(undefined)
          }
          setDeleteTarget(undefined)
          snackbar?.addMessage('Агент удалён', { variant: 'success' })
          load()
        })
        .catch((reason: unknown) => {
          setDeleteTarget(undefined)
          setActionError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось удалить агента',
          )
        })
        .finally(() => setIsDeleting(false))
    },
    [activeAgentId, load, snackbar],
  )

  return (
    <AgentsAppStyled>
      <AgentsAppHeaderStyled>
        <AgentsAppTitleStyled>Агенты</AgentsAppTitleStyled>
        <AgentsAppDescriptionStyled>
          Агенты работают на переиспользуемых конфигурациях Codex. Провайдеры и
          модели настраиваются отдельно и могут использоваться несколькими
          агентами.
        </AgentsAppDescriptionStyled>
      </AgentsAppHeaderStyled>
      {loadError === undefined ? null : (
        <AgentsAppErrorStyled role="alert">{loadError}</AgentsAppErrorStyled>
      )}
      <AgentsAppBodyStyled>
        <AgentsAppAgentList
          activeAgentId={activeAgent?.id}
          agents={agents ?? []}
          onCreate={handleStartCreate}
          onSelect={handleSelect}
        />
        <AgentsAppMainStyled
          aria-label="Выбранный агент"
          ref={mainRef}
          role="region"
        >
          {formMode === 'create' ? (
            <AgentWizard
              key="create"
              mode="create"
              onCancel={handleCancelForm}
              onSaved={handleSaved}
            />
          ) : null}
          {formMode === 'edit' && activeAgent !== undefined ? (
            <AgentWizard
              agent={activeAgent}
              key={`edit-${activeAgent.id}`}
              mode="edit"
              onCancel={handleCancelForm}
              onSaved={handleSaved}
            />
          ) : null}
          {formMode === 'list' && activeAgent !== undefined ? (
            <>
              {actionError === undefined ? null : (
                <AgentsAppErrorStyled role="alert">
                  {actionError}
                </AgentsAppErrorStyled>
              )}
              <AgentsAppAgentDetails
                agent={activeAgent}
                dialogsState={dialogsState}
                onChangeSettings={handleChangeSettings}
                onDelete={handleRequestDelete}
                onEdit={handleStartEdit}
                onNewDialog={handleNewDialog}
                onOpenConfig={handleOpenConfig}
                onOpenDialog={handleOpenDialog}
                onRetryDialogs={reloadDialogs}
              />
            </>
          ) : null}
          {formMode === 'list' &&
          agents !== undefined &&
          agents.length === 0 ? (
            <>
              <AgentsAppStatusStyled>
                Ни один агент ещё не настроен.
              </AgentsAppStatusStyled>
              {actionError === undefined ? null : (
                <AgentsAppErrorStyled role="alert">
                  {actionError}
                </AgentsAppErrorStyled>
              )}
              <AgentQuickSettings
                disabled={isQuickCreating}
                onChange={handleQuickSettingsChange}
                settings={quickSettingsRef.current}
              />
              <AgentsAppEmptyActionsStyled>
                <Button
                  isDisabled={isQuickCreating}
                  onPress={handleQuickCreateDefault}
                  variant="primary"
                >
                  Создать агента
                </Button>
                <Button onPress={handleStartCreate}>
                  Расширенные настройки
                </Button>
              </AgentsAppEmptyActionsStyled>
            </>
          ) : null}
          {agents === undefined && loadError === undefined ? (
            <AgentsAppStatusStyled role="status">
              Загрузка агентов…
            </AgentsAppStatusStyled>
          ) : null}
        </AgentsAppMainStyled>
      </AgentsAppBodyStyled>
      {deleteTarget === undefined ? null : (
        <AgentsAppConfirmDialog
          agent={deleteTarget}
          isDeleting={isDeleting}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />
      )}
    </AgentsAppStyled>
  )
}
