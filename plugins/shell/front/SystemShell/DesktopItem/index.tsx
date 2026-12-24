import type React from 'react'
import type { MouseEvent } from 'react'
import { useCallback } from 'react'

import { DesktopShortcut } from '@local-ai/ui-kit'

import type { SystemShellDesktopItemProps } from './interfaces'
import { SystemShellDesktopItemStyled } from './index.styles'

/** Отображает ярлык рабочего стола и открывает меню по правому щелчку. */
export const SystemShellDesktopItem: React.FC<SystemShellDesktopItemProps> = ({
  item,
  onOpen,
  onOpenMenu,
}) => {
  const ItemIcon = item.icon

  /** Открывает цель ярлыка. */
  const handleOpen = useCallback((): void => {
    onOpen(item)
  }, [item, onOpen])

  /** Показывает контекстное меню ярлыка в точке курсора. */
  const handleContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => {
      event.preventDefault()
      onOpenMenu(item, event.clientX, event.clientY)
    },
    [item, onOpenMenu],
  )

  return (
    <SystemShellDesktopItemStyled onContextMenu={handleContextMenu}>
      <DesktopShortcut
        icon={<ItemIcon aria-hidden="true" />}
        label={item.title}
        onOpen={handleOpen}
      />
    </SystemShellDesktopItemStyled>
  )
}
