import { requestGraphql } from '@local-ai/plugin-contracts/front'

import type {
  CreateDesktopShortcutInput,
  DesktopShortcut,
  DesktopShortcutAgentTarget,
  UpdateDesktopShortcutInput,
} from './contracts'

const SHORTCUT_FIELDS = `
  id
  title
  icon
  targetKind
  targetId
  order
  createdAt
  updatedAt
`

const DESKTOP_SHORTCUTS_QUERY = `query DesktopShortcuts {
  desktopShortcuts { ${SHORTCUT_FIELDS} }
}`

const DESKTOP_SHORTCUT_AGENT_TARGETS_QUERY = `query DesktopShortcutAgentTargets {
  agents { id name }
}`

const CREATE_DESKTOP_SHORTCUT_MUTATION = `mutation CreateDesktopShortcut(
  $title: String!
  $icon: String!
  $targetKind: String!
  $targetId: String!
  $order: Int
) {
  createDesktopShortcut(
    title: $title
    icon: $icon
    targetKind: $targetKind
    targetId: $targetId
    order: $order
  ) { ${SHORTCUT_FIELDS} }
}`

const UPDATE_DESKTOP_SHORTCUT_MUTATION = `mutation UpdateDesktopShortcut(
  $id: String!
  $title: String
  $icon: String
  $targetKind: String
  $targetId: String
  $order: Int
) {
  updateDesktopShortcut(
    id: $id
    title: $title
    icon: $icon
    targetKind: $targetKind
    targetId: $targetId
    order: $order
  ) { ${SHORTCUT_FIELDS} }
}`

const DELETE_DESKTOP_SHORTCUT_MUTATION = `mutation DeleteDesktopShortcut($id: String!) {
  deleteDesktopShortcut(id: $id)
}`

/** Загружает сохранённые ярлыки рабочего стола. */
export async function fetchDesktopShortcuts(
  signal?: AbortSignal,
): Promise<readonly DesktopShortcut[]> {
  const data = await requestGraphql<{
    readonly desktopShortcuts: readonly DesktopShortcut[]
  }>(DESKTOP_SHORTCUTS_QUERY, {}, signal)

  return data.desktopShortcuts
}

/** Загружает агентов, на которых можно создать ярлык рабочего стола. */
export async function fetchDesktopShortcutAgentTargets(
  signal?: AbortSignal,
): Promise<readonly DesktopShortcutAgentTarget[]> {
  const data = await requestGraphql<{
    readonly agents: readonly DesktopShortcutAgentTarget[]
  }>(DESKTOP_SHORTCUT_AGENT_TARGETS_QUERY, {}, signal)

  return data.agents
}

/** Создаёт ярлык рабочего стола. */
export async function createDesktopShortcut(
  input: CreateDesktopShortcutInput,
): Promise<DesktopShortcut> {
  const data = await requestGraphql<{
    readonly createDesktopShortcut: DesktopShortcut
  }>(CREATE_DESKTOP_SHORTCUT_MUTATION, {
    title: input.title,
    icon: input.icon,
    targetKind: input.targetKind,
    targetId: input.targetId,
    ...(input.order === undefined ? {} : { order: input.order }),
  })

  return data.createDesktopShortcut
}

/** Изменяет ярлык рабочего стола. */
export async function updateDesktopShortcut(
  id: string,
  input: UpdateDesktopShortcutInput,
): Promise<DesktopShortcut> {
  const data = await requestGraphql<{
    readonly updateDesktopShortcut: DesktopShortcut
  }>(UPDATE_DESKTOP_SHORTCUT_MUTATION, {
    id,
    ...(input.title === undefined ? {} : { title: input.title }),
    ...(input.icon === undefined ? {} : { icon: input.icon }),
    ...(input.targetKind === undefined ? {} : { targetKind: input.targetKind }),
    ...(input.targetId === undefined ? {} : { targetId: input.targetId }),
    ...(input.order === undefined ? {} : { order: input.order }),
  })

  return data.updateDesktopShortcut
}

/** Удаляет ярлык рабочего стола. */
export async function deleteDesktopShortcut(id: string): Promise<void> {
  await requestGraphql<{ readonly deleteDesktopShortcut: boolean }>(
    DELETE_DESKTOP_SHORTCUT_MUTATION,
    { id },
  )
}
