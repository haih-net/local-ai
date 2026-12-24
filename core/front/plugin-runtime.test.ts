import type {
  FrontPlugin,
  FrontPluginEntry,
  SystemAppDefinition,
} from '../contracts/front'

import { activateFrontPlugins } from './plugin-runtime'

/** Возвращает пустой компонент приложения для тестовых вкладов. */
const TestApp: SystemAppDefinition['component'] = () => null

/** Создаёт описание приложения с уникальным идентификатором. */
const appDefinition = (id: string): SystemAppDefinition => ({
  id,
  title: id,
  description: id,
  icon: () => null,
  component: TestApp,
})

/** Создаёт запись плагина с заданными зависимостями и активацией. */
const entry = (
  id: string,
  plugin: FrontPlugin,
  dependencies: readonly string[] = [],
): FrontPluginEntry => ({
  manifest: {
    schemaVersion: 1,
    id,
    name: id,
    version: '1.0.0',
    dependencies,
  },
  load: async () => ({ default: plugin }),
})

describe('activateFrontPlugins', () => {
  it('активирует зависимости раньше зависимых плагинов', async () => {
    const order: string[] = []
    const dependency = entry('dependency', {
      id: 'dependency',
      activate: () => {
        order.push('dependency')
      },
    })

    const dependent = entry(
      'dependent',
      {
        id: 'dependent',
        activate: () => {
          order.push('dependent')
        },
      },
      ['dependency'],
    )

    const snapshot = await activateFrontPlugins([dependent, dependency])

    expect(order).toEqual(['dependency', 'dependent'])
    expect(snapshot.activePluginIds).toEqual(['dependency', 'dependent'])
  })

  it('откатывает частичную регистрацию после ошибки активации', async () => {
    const snapshot = await activateFrontPlugins([
      entry('broken', {
        id: 'broken',
        activate: ({ registerSystemApp }) => {
          registerSystemApp(appDefinition('partial'))
          throw new Error('сломанная активация')
        },
      }),
    ])

    expect(snapshot.contributions.systemApps).toHaveLength(0)
    expect(snapshot.issues).toContainEqual({
      pluginId: 'broken',
      message: 'сломанная активация',
    })
  })

  it('запрещает двум плагинам занять одно имя приложения', async () => {
    const registerDuplicate = (pluginId: string): FrontPlugin => ({
      id: pluginId,
      activate: ({ registerSystemApp }) => {
        registerSystemApp(appDefinition('shared'))
      },
    })

    const snapshot = await activateFrontPlugins([
      entry('first', registerDuplicate('first')),
      entry('second', registerDuplicate('second')),
    ])

    expect(snapshot.contributions.systemApps).toHaveLength(1)
    expect(snapshot.contributions.systemApps[0]?.sourcePluginId).toBe('first')
    expect(snapshot.activePluginIds).toEqual(['first'])
  })
})
