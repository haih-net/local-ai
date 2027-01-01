import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

import { Window } from '.'

describe('Window', () => {
  it('передаёт нажатия оконных кнопок', async () => {
    const onMinimize = vi.fn()
    const onMaximize = vi.fn()
    const onClose = vi.fn()
    const user = userEvent.setup()

    render(
      <Window
        onClose={onClose}
        onMaximize={onMaximize}
        onMinimize={onMinimize}
        title="Настройки"
      >
        Содержимое
      </Window>,
    )

    await user.click(screen.getByRole('button', { name: 'Свернуть' }))
    await user.click(screen.getByRole('button', { name: 'Развернуть' }))
    await user.click(screen.getByRole('button', { name: 'Закрыть' }))

    expect(onMinimize).toHaveBeenCalledOnce()
    expect(onMaximize).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('показывает восстановление вместо разворачивания', () => {
    render(
      <Window maximized onMaximize={vi.fn()} title="Настройки">
        Содержимое
      </Window>,
    )

    expect(
      screen.getByRole('button', { name: 'Восстановить окно' }),
    ).toBeInTheDocument()
  })

  it('передаёт смещение при перетаскивании за заголовок', () => {
    const onMove = vi.fn()
    render(
      <Window
        onMove={onMove}
        position={{ x: 20, y: 30 }}
        title="Перетаскиваемое"
      >
        Содержимое
      </Window>,
    )

    const title = screen.getByText('Перетаскиваемое')
    fireEvent.pointerDown(title, {
      button: 0,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
    })
    fireEvent.pointerMove(title, { clientX: 145, clientY: 125, pointerId: 1 })
    fireEvent.pointerUp(title, { pointerId: 1 })

    expect(onMove).toHaveBeenCalledWith({ x: 65, y: 55 })
  })

  it.each([
    ['e', 20, 10, { width: 420, height: 300 }, undefined],
    ['w', 20, 10, { width: 380, height: 300 }, { x: 220, y: 100 }],
    ['n', 20, 10, { width: 400, height: 290 }, { x: 200, y: 110 }],
    ['s', 20, 10, { width: 400, height: 310 }, undefined],
    ['se', 20, 10, { width: 420, height: 310 }, undefined],
    ['sw', 20, 10, { width: 380, height: 310 }, { x: 220, y: 100 }],
    ['ne', 20, 10, { width: 420, height: 290 }, { x: 200, y: 110 }],
    ['nw', 20, 10, { width: 380, height: 290 }, { x: 220, y: 110 }],
  ])(
    'меняет размер за край %s',
    (direction, deltaX, deltaY, expectedSize, expectedPosition) => {
      const onMove = vi.fn()
      const onResize = vi.fn()
      render(
        <Window
          onMove={onMove}
          onResize={onResize}
          position={{ x: 200, y: 100 }}
          size={{ width: 400, height: 300 }}
          title="Изменяемое"
        >
          Содержимое
        </Window>,
      )

      const dialog = screen.getByRole('dialog', { name: 'Изменяемое' })
      const stage = dialog.parentElement

      if (!stage) {
        throw new Error('Не найдена область окна')
      }

      vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
        bottom: 700,
        height: 700,
        left: 0,
        right: 1000,
        top: 0,
        width: 1000,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })

      const handle = dialog.querySelector<HTMLElement>(
        `[data-resize-direction="${direction}"]`,
      )

      if (!handle) {
        throw new Error(`Не найден маркер изменения размера ${direction}`)
      }

      fireEvent.pointerDown(handle, {
        button: 0,
        clientX: 300,
        clientY: 200,
        pointerId: 1,
      })
      fireEvent.pointerMove(handle, {
        clientX: 300 + deltaX,
        clientY: 200 + deltaY,
        pointerId: 1,
      })
      fireEvent.pointerUp(handle, { pointerId: 1 })

      expect(onResize).toHaveBeenCalledWith(expectedSize)

      if (expectedPosition) {
        expect(onMove).toHaveBeenCalledWith(expectedPosition)
      } else {
        expect(onMove).not.toHaveBeenCalled()
      }
    },
  )

  it('не уменьшает окно меньше допустимого размера', () => {
    const onMove = vi.fn()
    const onResize = vi.fn()
    render(
      <Window
        onMove={onMove}
        onResize={onResize}
        position={{ x: 200, y: 100 }}
        size={{ width: 400, height: 300 }}
        title="Изменяемое"
      >
        Содержимое
      </Window>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Изменяемое' })
    const handle = dialog.querySelector<HTMLElement>(
      '[data-resize-direction="nw"]',
    )

    if (!handle) {
      throw new Error('Не найден маркер изменения размера nw')
    }

    fireEvent.pointerDown(handle, {
      button: 0,
      clientX: 300,
      clientY: 200,
      pointerId: 1,
    })
    fireEvent.pointerMove(handle, {
      clientX: 1300,
      clientY: 1200,
      pointerId: 1,
    })
    fireEvent.pointerUp(handle, { pointerId: 1 })

    expect(onResize).toHaveBeenCalledWith({ width: 320, height: 224 })
    expect(onMove).toHaveBeenCalledWith({ x: 280, y: 176 })
  })

  it('ведёт окно за указателем без вызова onMove до отпускания', () => {
    const onMove = vi.fn()
    render(
      <Window
        onMove={onMove}
        position={{ x: 20, y: 30 }}
        title="Перетаскиваемое"
      >
        Содержимое
      </Window>,
    )

    const title = screen.getByText('Перетаскиваемое')
    const dialog = screen.getByRole('dialog', { name: 'Перетаскиваемое' })

    fireEvent.pointerDown(title, {
      button: 0,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
    })
    fireEvent.pointerMove(title, { clientX: 145, clientY: 125, pointerId: 1 })

    expect(onMove).not.toHaveBeenCalled()
    expect(dialog.style.getPropertyValue('--local-ai-window-x')).toBe('65px')
    expect(dialog.style.getPropertyValue('--local-ai-window-y')).toBe('55px')

    fireEvent.pointerUp(title, { pointerId: 1 })

    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove).toHaveBeenCalledWith({ x: 65, y: 55 })
    expect(dialog.style.getPropertyValue('--local-ai-window-x')).toBe('20px')
  })

  it('возвращает окно на место, если перетаскивание отменили', () => {
    const onMove = vi.fn()
    render(
      <Window
        onMove={onMove}
        position={{ x: 20, y: 30 }}
        title="Перетаскиваемое"
      >
        Содержимое
      </Window>,
    )

    const title = screen.getByText('Перетаскиваемое')
    const dialog = screen.getByRole('dialog', { name: 'Перетаскиваемое' })

    fireEvent.pointerDown(title, {
      button: 0,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
    })
    fireEvent.pointerMove(title, { clientX: 145, clientY: 125, pointerId: 1 })
    fireEvent.pointerCancel(title, { pointerId: 1 })

    expect(onMove).not.toHaveBeenCalled()
    expect(dialog.style.getPropertyValue('--local-ai-window-x')).toBe('20px')
  })
})
