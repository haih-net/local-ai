import type React from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { useCallback, useId, useState } from 'react'

import type { TabsProps } from './interfaces'
import {
  TabsListStyled,
  TabsPanelStyled,
  TabsTabStyled,
  TabsStyled,
} from './index.styles'

/**
 * Показывает переключаемые вкладки с доступным управлением с клавиатуры.
 * Поддерживает управляемый и неуправляемый режимы выбора.
 */
export const Tabs: React.FC<TabsProps> = ({
  defaultSelectedId,
  items,
  label,
  onSelect,
  selectedId,
}) => {
  const baseId = useId()
  const [uncontrolledId, setUncontrolledId] = useState<string | undefined>(
    defaultSelectedId,
  )

  const requestedId = selectedId ?? uncontrolledId
  const activeItem = items.find((item) => item.id === requestedId) ?? items[0]

  /** Выбирает вкладку и сообщает о смене управляющему родителю. */
  const selectTab = useCallback(
    (id: string): void => {
      if (selectedId === undefined) {
        setUncontrolledId(id)
      }

      onSelect?.(id)
    },
    [onSelect, selectedId],
  )

  /** Переключает вкладки стрелками, Home и End, не покидая список. */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      if (activeItem === undefined) {
        return
      }

      const currentIndex = items.findIndex((item) => item.id === activeItem.id)
      let nextIndex: number | undefined

      if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex + 1) % items.length
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex - 1 + items.length) % items.length
      } else if (event.key === 'Home') {
        nextIndex = 0
      } else if (event.key === 'End') {
        nextIndex = items.length - 1
      }

      if (nextIndex === undefined) {
        return
      }

      const nextItem = items[nextIndex]

      if (nextItem === undefined) {
        return
      }

      event.preventDefault()
      selectTab(nextItem.id)
      document.getElementById(`${baseId}-tab-${nextItem.id}`)?.focus()
    },
    [activeItem, baseId, items, selectTab],
  )

  /** Выбирает вкладку по клику на её кнопку. */
  const handleTabClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const id = event.currentTarget.dataset.tabId

      if (id !== undefined) {
        selectTab(id)
      }
    },
    [selectTab],
  )

  if (items.length === 0 || activeItem === undefined) {
    return null
  }

  const activeTabId = `${baseId}-tab-${activeItem.id}`
  const activePanelId = `${baseId}-panel-${activeItem.id}`

  return (
    <TabsStyled>
      <TabsListStyled
        aria-label={label}
        onKeyDown={handleKeyDown}
        role="tablist"
      >
        {items.map((item) => {
          const isSelected = item.id === activeItem.id

          return (
            <TabsTabStyled
              aria-controls={`${baseId}-panel-${item.id}`}
              aria-selected={isSelected}
              data-tab-id={item.id}
              id={`${baseId}-tab-${item.id}`}
              key={item.id}
              onClick={handleTabClick}
              role="tab"
              tabIndex={isSelected ? 0 : -1}
              type="button"
            >
              {item.label}
            </TabsTabStyled>
          )
        })}
      </TabsListStyled>
      <TabsPanelStyled
        aria-labelledby={activeTabId}
        id={activePanelId}
        role="tabpanel"
        tabIndex={0}
      >
        {activeItem.content}
      </TabsPanelStyled>
    </TabsStyled>
  )
}
