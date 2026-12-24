import type React from 'react'
import type { ChangeEvent } from 'react'
import { useCallback, useState } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { CreateDesktopShortcutInput } from '../../api/contracts'
import type { DesktopShortcutTargetKind } from '../../api/contracts'
import {
  DEFAULT_SHORTCUT_ICON,
  SHORTCUT_ICON_OPTIONS,
  resolveShortcutIcon,
} from '../shortcutIcons'
import type { SystemShellShortcutDialogProps } from './interfaces'
import {
  SystemShellShortcutDialogActionsStyled,
  SystemShellShortcutDialogBackdropStyled,
  SystemShellShortcutDialogErrorStyled,
  SystemShellShortcutDialogFieldStyled,
  SystemShellShortcutDialogIconPreviewStyled,
  SystemShellShortcutDialogIconRowStyled,
  SystemShellShortcutDialogInputStyled,
  SystemShellShortcutDialogLabelStyled,
  SystemShellShortcutDialogSelectStyled,
  SystemShellShortcutDialogStyled,
  SystemShellShortcutDialogTargetKindButtonStyled,
  SystemShellShortcutDialogTargetKindStyled,
  SystemShellShortcutDialogTitleStyled,
} from './index.styles'

/** Создаёт или изменяет название, иконку и цель ярлыка рабочего стола. */
export const SystemShellShortcutDialog: React.FC<
  SystemShellShortcutDialogProps
> = ({ state, apps, agents, isSaving, error, onSubmit, onCancel }) => {
  const [title, setTitle] = useState(state.shortcut?.title ?? '')
  const [icon, setIcon] = useState(
    state.shortcut?.icon ?? DEFAULT_SHORTCUT_ICON,
  )

  const [targetKind, setTargetKind] = useState<DesktopShortcutTargetKind>(
    state.shortcut?.targetKind ?? 'app',
  )

  const [targetId, setTargetId] = useState(
    state.shortcut?.targetId ?? apps[0]?.id ?? '',
  )

  const [showErrors, setShowErrors] = useState(false)

  const SelectedIcon = resolveShortcutIcon(icon)

  /** Обновляет название ярлыка. */
  const handleTitleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setTitle(event.target.value)
      setShowErrors(false)
    },
    [],
  )

  /** Обновляет иконку ярлыка из набора lucide. */
  const handleIconChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      setIcon(event.target.value)
    },
    [],
  )

  /** Переключает цель ярлыка на системное приложение. */
  const handleTargetKindApp = useCallback((): void => {
    setTargetKind('app')
    setTargetId((current) =>
      apps.some((app) => app.id === current) ? current : (apps[0]?.id ?? ''),
    )
    setShowErrors(false)
  }, [apps])

  /** Переключает цель ярлыка на агента. */
  const handleTargetKindAgent = useCallback((): void => {
    setTargetKind('agent')
    setTargetId((current) =>
      agents.some((agent) => agent.id === current)
        ? current
        : (agents[0]?.id ?? ''),
    )
    setShowErrors(false)
  }, [agents])

  /** Обновляет выбранную цель ярлыка. */
  const handleTargetChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>): void => {
      setTargetId(event.target.value)
      setShowErrors(false)
    },
    [],
  )

  const trimmedTitle = title.trim()
  const titleError =
    trimmedTitle.length === 0
      ? 'Укажите название ярлыка'
      : trimmedTitle.length > 200
        ? 'Название не должно превышать 200 символов'
        : undefined

  const targetError =
    targetKind === 'agent' && agents.length === 0
      ? 'Нет доступных агентов для ярлыка'
      : targetId.length === 0
        ? 'Выберите цель ярлыка'
        : undefined

  /** Проверяет поля и сохраняет ярлык. */
  const handleSubmit = useCallback((): void => {
    if (titleError !== undefined || targetError !== undefined) {
      setShowErrors(true)
      return
    }
    const input: CreateDesktopShortcutInput = {
      title: trimmedTitle,
      icon,
      targetKind,
      targetId,
    }

    onSubmit(input)
  }, [
    icon,
    onSubmit,
    targetError,
    targetId,
    targetKind,
    titleError,
    trimmedTitle,
  ])

  const visibleTitleError = showErrors ? titleError : undefined
  const visibleTargetError = showErrors ? targetError : undefined

  return (
    <SystemShellShortcutDialogBackdropStyled>
      <SystemShellShortcutDialogStyled
        aria-label={state.mode === 'create' ? 'Новый ярлык' : 'Изменить ярлык'}
        aria-modal="true"
        role="dialog"
      >
        <SystemShellShortcutDialogTitleStyled>
          {state.mode === 'create' ? 'Новый ярлык' : 'Изменить ярлык'}
        </SystemShellShortcutDialogTitleStyled>
        <SystemShellShortcutDialogFieldStyled>
          <SystemShellShortcutDialogLabelStyled htmlFor="shortcut-dialog-title">
            Название
          </SystemShellShortcutDialogLabelStyled>
          <SystemShellShortcutDialogInputStyled
            disabled={isSaving}
            id="shortcut-dialog-title"
            onChange={handleTitleChange}
            value={title}
          />
          {visibleTitleError === undefined ? null : (
            <SystemShellShortcutDialogErrorStyled role="alert">
              {visibleTitleError}
            </SystemShellShortcutDialogErrorStyled>
          )}
        </SystemShellShortcutDialogFieldStyled>
        <SystemShellShortcutDialogFieldStyled>
          <SystemShellShortcutDialogLabelStyled htmlFor="shortcut-dialog-icon">
            Иконка
          </SystemShellShortcutDialogLabelStyled>
          <SystemShellShortcutDialogIconRowStyled>
            <SystemShellShortcutDialogIconPreviewStyled aria-hidden="true">
              <SelectedIcon />
            </SystemShellShortcutDialogIconPreviewStyled>
            <SystemShellShortcutDialogSelectStyled
              disabled={isSaving}
              id="shortcut-dialog-icon"
              onChange={handleIconChange}
              value={icon}
            >
              {SHORTCUT_ICON_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </SystemShellShortcutDialogSelectStyled>
          </SystemShellShortcutDialogIconRowStyled>
        </SystemShellShortcutDialogFieldStyled>
        <SystemShellShortcutDialogFieldStyled>
          <SystemShellShortcutDialogLabelStyled>
            Тип цели
          </SystemShellShortcutDialogLabelStyled>
          <SystemShellShortcutDialogTargetKindStyled
            aria-label="Тип цели ярлыка"
            role="group"
          >
            <SystemShellShortcutDialogTargetKindButtonStyled
              aria-pressed={targetKind === 'app'}
              disabled={isSaving}
              onClick={handleTargetKindApp}
              type="button"
            >
              Приложение
            </SystemShellShortcutDialogTargetKindButtonStyled>
            <SystemShellShortcutDialogTargetKindButtonStyled
              aria-pressed={targetKind === 'agent'}
              disabled={isSaving}
              onClick={handleTargetKindAgent}
              type="button"
            >
              Агент
            </SystemShellShortcutDialogTargetKindButtonStyled>
          </SystemShellShortcutDialogTargetKindStyled>
        </SystemShellShortcutDialogFieldStyled>
        <SystemShellShortcutDialogFieldStyled>
          <SystemShellShortcutDialogLabelStyled htmlFor="shortcut-dialog-target">
            Цель ярлыка
          </SystemShellShortcutDialogLabelStyled>
          <SystemShellShortcutDialogSelectStyled
            disabled={isSaving}
            id="shortcut-dialog-target"
            onChange={handleTargetChange}
            value={targetId}
          >
            {targetKind === 'app'
              ? apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.title}
                  </option>
                ))
              : agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
          </SystemShellShortcutDialogSelectStyled>
          {visibleTargetError === undefined ? null : (
            <SystemShellShortcutDialogErrorStyled role="alert">
              {visibleTargetError}
            </SystemShellShortcutDialogErrorStyled>
          )}
        </SystemShellShortcutDialogFieldStyled>
        {error === undefined ? null : (
          <SystemShellShortcutDialogErrorStyled role="alert">
            {error}
          </SystemShellShortcutDialogErrorStyled>
        )}
        <SystemShellShortcutDialogActionsStyled>
          <Button isDisabled={isSaving} onPress={onCancel} variant="ghost">
            Отмена
          </Button>
          <Button
            isDisabled={isSaving}
            onPress={handleSubmit}
            variant="primary"
          >
            {state.mode === 'create' ? 'Создать ярлык' : 'Сохранить'}
          </Button>
        </SystemShellShortcutDialogActionsStyled>
      </SystemShellShortcutDialogStyled>
    </SystemShellShortcutDialogBackdropStyled>
  )
}
