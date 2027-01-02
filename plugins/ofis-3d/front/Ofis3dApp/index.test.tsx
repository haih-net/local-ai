import { act, fireEvent, render, screen } from '@testing-library/react'
import { useCallback } from 'react'
import { beforeEach, vi } from 'vitest'

import type { Ofis3dAgent } from '../interfaces'
import { OPEN_SYSTEM_APP_EVENT } from '@local-ai/plugin-contracts/front'
import type { OpenSystemAppEventDetail } from '@local-ai/plugin-contracts/front'
import { Ofis3dApp } from '.'

const sceneModule = vi.hoisted(() => {
  let release: (() => void) | undefined
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })

  return {
    ready,
    release: (): void => {
      release?.()
    },
  }
})

const api = vi.hoisted(() => ({
  fetchAgents: vi.fn<() => Promise<readonly Ofis3dAgent[]>>(),
}))

vi.mock('../api/agents', () => ({
  fetchOfis3dAgents: () => api.fetchAgents(),
}))

vi.mock('../api/avatarUrls', () => ({
  resolveOfis3dAvatarUrls: async (
    agents: readonly Ofis3dAgent[],
  ): Promise<readonly Ofis3dAgent[]> =>
    agents.map((agent) => ({
      ...agent,
      avatarUrl: `/images/generated/avatars/${agent.id}.glb`,
    })),
}))

vi.mock('../Ofis3dScene', async () => {
  await sceneModule.ready

  return {
    Ofis3dScene: ({
      agents,
      onSelectAgent,
      onOpenAgent,
    }: {
      agents: readonly { id: string; name: string; avatarUrl: string }[]
      onSelectAgent?: (agentId: string) => void
      onOpenAgent?: (agentId: string) => void
    }) => {
      /** Выбирает CTO в моке сцены: так тест нажимает на аватар. */
      const handleSelect = useCallback((): void => {
        onSelectAgent?.('cto')
      }, [onSelectAgent])

      /** Открывает диалог CTO в моке сцены: так тест делает двойной клик. */
      const handleOpen = useCallback((): void => {
        onOpenAgent?.('cto')
      }, [onOpenAgent])

      const rows = agents.map((agent) => (
        <span key={agent.id}>
          {agent.name}:{agent.avatarUrl}
        </span>
      ))

      return (
        <div data-testid="ofis-3d-scene">
          {rows}
          <button onClick={handleSelect} type="button">
            выбрать
          </button>
          <button onClick={handleOpen} type="button">
            открыть
          </button>
        </div>
      )
    },
  }
})

/** Отдаёт список из ядра: CTO и HR в стабильном порядке имён. */
const mockAgents: readonly Ofis3dAgent[] = [
  { id: 'hr', name: 'HR' },
  { id: 'cto', name: 'CTO' },
]

describe('Ofis3dApp', () => {
  beforeEach(() => {
    api.fetchAgents.mockReset()
    api.fetchAgents.mockResolvedValue(mockAgents)
  })

  it('показывает заглушки загрузки агентов и чанка сцены, затем — агентов из ядра', async () => {
    render(<Ofis3dApp />)

    expect(screen.getByRole('status')).toHaveTextContent('Загрузка офиса')
    expect(await screen.findByText('Загрузка сцены…')).toBeInTheDocument()

    await act(async () => {
      sceneModule.release()
    })

    const scene = await screen.findByTestId('ofis-3d-scene')

    expect(scene).toHaveTextContent('HR:/images/generated/avatars/hr.glb')
    expect(scene).toHaveTextContent('CTO:/images/generated/avatars/cto.glb')
  })

  it('показывает выбранного агента и открывает с ним окно «ИИ-Агент»', async () => {
    const opened: OpenSystemAppEventDetail[] = []

    window.addEventListener(OPEN_SYSTEM_APP_EVENT, (event) => {
      opened.push((event as CustomEvent<OpenSystemAppEventDetail>).detail)
    })

    sceneModule.release()
    render(<Ofis3dApp />)

    await screen.findByTestId('ofis-3d-scene')
    expect(
      screen.getByText('Кликните по аватару, чтобы выбрать'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText('выбрать'))
    expect(screen.getByText('Выбран: CTO')).toBeInTheDocument()

    fireEvent.click(screen.getByText('открыть'))
    expect(opened).toEqual([
      { appId: 'main-agent', params: { agentId: 'cto' } },
    ])
  })

  it('перезагружает список агентов по событию об изменении состава', async () => {
    sceneModule.release()
    render(<Ofis3dApp />)

    await screen.findByTestId('ofis-3d-scene')
    expect(api.fetchAgents).toHaveBeenCalledTimes(1)

    api.fetchAgents.mockResolvedValue([{ id: 'new', name: 'Новый агент' }])

    await act(async () => {
      window.dispatchEvent(new CustomEvent('local-ai:agents-changed'))
    })

    expect(api.fetchAgents).toHaveBeenCalledTimes(2)
    expect(await screen.findByTestId('ofis-3d-scene')).toHaveTextContent(
      'Новый агент:/images/generated/avatars/new.glb',
    )
  })

  it('показывает ошибку, если ядро не отдало список агентов', async () => {
    api.fetchAgents.mockRejectedValue(new Error('нет связи'))
    sceneModule.release()

    render(<Ofis3dApp />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось загрузить агентов: нет связи',
    )
  })

  it('берёт мок-агентов пропсом и не ходит в ядро', async () => {
    sceneModule.release()
    render(
      <Ofis3dApp
        agents={[{ id: 'cto', name: 'CTO', avatarUrl: '/images/cto.glb' }]}
      />,
    )

    expect(await screen.findByTestId('ofis-3d-scene')).toHaveTextContent(
      'CTO:/images/cto.glb',
    )
    expect(api.fetchAgents).not.toHaveBeenCalled()
  })

  it('подсказывает управление сценой', async () => {
    sceneModule.release()
    render(<Ofis3dApp />)

    await screen.findByTestId('ofis-3d-scene')
    expect(screen.getByText(/двойной клик/)).toBeInTheDocument()
  })
})
