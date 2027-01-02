import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'

import { OFIS3D_MOCK_AGENTS, createOfis3dMockAgents } from '../mockAgents'
import { Ofis3dScene } from '.'

const canvasProps: Array<Record<string, unknown>> = []
const contentProps: Array<Record<string, unknown>> = []

vi.mock('@react-three/fiber', () => ({
  Canvas: (props: Record<string, unknown>): React.ReactElement => {
    canvasProps.push(props)

    return (
      <div data-testid="ofis-3d-canvas">
        {props.children as React.ReactNode}
      </div>
    )
  },
}))

vi.mock('./Content', () => ({
  Ofis3dSceneContent: (props: Record<string, unknown>): null => {
    contentProps.push(props)

    return null
  },
}))

describe('Ofis3dScene', () => {
  beforeEach(() => {
    canvasProps.length = 0
    contentProps.length = 0
  })

  it('создаёт ортокамеру с изометрической позицией и ленивой перерисовкой', () => {
    render(<Ofis3dScene agents={OFIS3D_MOCK_AGENTS} />)

    expect(screen.getByTestId('ofis-3d-canvas')).toBeInTheDocument()
    expect(canvasProps[0]).toMatchObject({
      orthographic: true,
      frameloop: 'demand',
      camera: { position: [12, 12, 12], zoom: 64 },
    })
  })

  it('передаёт в канвас запасной текст на случай недоступности WebGL', () => {
    render(<Ofis3dScene agents={OFIS3D_MOCK_AGENTS} />)
    const fallback = canvasProps[0]?.fallback as React.ReactElement<{
      children: string
    }>

    expect(fallback.props.children).toContain('WebGL')
  })

  it('отдаёт содержимому агентов и раскладку офиса под них', () => {
    render(<Ofis3dScene agents={OFIS3D_MOCK_AGENTS} selectedAgentId="cto" />)

    expect(contentProps.at(-1)).toMatchObject({ selectedAgentId: 'cto' })
    expect(
      (contentProps.at(-1)?.office as { workplaces: unknown[] }).workplaces,
    ).toHaveLength(OFIS3D_MOCK_AGENTS.length)
  })

  it('уменьшает стартовый зум, чтобы комната на 20 агентов помещалась в окно', () => {
    render(<Ofis3dScene agents={createOfis3dMockAgents(20)} />)

    const camera = canvasProps.at(-1)?.camera as { zoom: number }

    expect(camera.zoom).toBeLessThan(64)
    expect(camera.zoom).toBeGreaterThanOrEqual(24)
  })
})
