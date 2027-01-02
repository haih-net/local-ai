import { Group, Mesh } from 'three'

import { OFIS3D_AGENT_USER_DATA_KEY, readOfis3dAgentId } from './agentPicking'

describe('readOfis3dAgentId', () => {
  it('находит id агента в дочернем узле группы аватара', () => {
    const avatar = new Group()

    avatar.userData[OFIS3D_AGENT_USER_DATA_KEY] = 'agent-1'

    const model = new Mesh()

    avatar.add(model)

    expect(readOfis3dAgentId(model)).toBe('agent-1')
  })

  it('не находит агента у мебели и пола', () => {
    expect(readOfis3dAgentId(new Mesh())).toBeNull()
    expect(readOfis3dAgentId(null)).toBeNull()
  })
})
