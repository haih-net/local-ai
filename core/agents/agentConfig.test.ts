import { describe, expect, it } from 'vitest'

import {
  AgentConfigError,
  parseAgentConfigText,
  serializeAgentConfig,
  setAgentConfigValue,
  validateAgentConfigDocument,
} from './agentConfig'
import { agentConfigSchema, defaultAgentConfigText } from './agentConfigSchema'

describe('Конфигурация агента', () => {
  it('разбирает шаблон нового агента без нарушений', () => {
    const document = parseAgentConfigText(defaultAgentConfigText)

    expect(document).toMatchObject({
      model: 'deepseek/deepseek-v4.1-flash-1214',
      model_provider: 'polza',
      model_reasoning_effort: 'medium',
      approval_policy: 'never',
      sandbox_mode: 'danger-full-access',
      sandbox_workspace_write: { network_access: true },
      include_permissions_instructions: false,
      project_doc_max_bytes: 0,
      include_environment_context: false,
      web_search: 'disabled',
      skills: { include_instructions: true },
      agents: { enabled: false },
      features: {
        shell_tool: false,
        omit_skill_descriptions: false,
        view_image: false,
        goals: false,
        sleep_tool: true,
        plugins: false,
      },
      tools: { experimental_request_user_input: { enabled: false } },
      model_providers: {
        polza: {
          base_url: 'https://polza.ai/api/v1/',
          env_key: 'POLZA_API_KEY',
        },
      },
    })
  })

  it('выключает командную оболочку и не упоминает устаревший multi_agent', () => {
    const document = parseAgentConfigText(defaultAgentConfigText)

    expect(document.features).toHaveProperty('shell_tool', false)
    expect(document.features).not.toHaveProperty('multi_agent')
  })

  it('отключает проектные AGENTS.md в шаблоне нового агента', () => {
    const document = parseAgentConfigText(defaultAgentConfigText)

    expect(document.project_doc_max_bytes).toBe(0)
  })

  it('помечает главные настройки простой формы и предупреждает о субагентах', () => {
    const fields = agentConfigSchema.groups.flatMap((group) => group.fields)
    const quickPaths = fields
      .filter((field) => field.quick === true)
      .map((field) => field.path.join('.'))

    expect(quickPaths).toEqual([
      'features.shell_tool',
      'skills.include_instructions',
    ])

    const multiAgent = fields.find(
      (field) => field.path.join('.') === 'agents.enabled',
    )

    expect(multiAgent?.quick).toBeUndefined()
    expect(multiAgent?.warning).toMatch(/не рекомендуется/i)

    const defaults = new Map(
      fields
        .filter((field) => field.default !== undefined)
        .map((field) => [field.path.join('.'), field.default]),
    )

    expect(defaults.get('features.shell_tool')).toBe(false)
    expect(defaults.get('skills.include_instructions')).toBe(true)
    expect(defaults.get('features.sleep_tool')).toBe(true)
  })

  it('сохраняет верхнеуровневые ключи выше секций при сериализации', () => {
    const text = serializeAgentConfig({
      model: 'gpt-5-codex',
      model_provider: 'polza',
      features: { goals: false },
      skills: { config: [{ path: '/skills/a/SKILL.md', enabled: false }] },
      model_providers: {
        polza: {
          name: 'Polza.ai',
          base_url: 'https://polza.ai/api/v1/',
          env_key: 'POLZA_API_KEY',
          wire_api: 'responses',
        },
      },
    })

    const firstSection = text.indexOf('[')
    expect(text.indexOf('model =')).toBeLessThan(firstSection)
    expect(text.indexOf('model_provider =')).toBeLessThan(firstSection)
    expect(parseAgentConfigText(text)).toMatchObject({
      model: 'gpt-5-codex',
      model_provider: 'polza',
      features: { goals: false },
      model_providers: { polza: { wire_api: 'responses' } },
    })
  })

  it('сохраняет неизвестные ключи при структурной правке известного поля', () => {
    const source = `model = "старая"
unknown_top = "оставить"

[unknown_section]
value = 42

[features]
goals = true
unknown_feature = "тоже оставить"
`

    const document = parseAgentConfigText(source)
    const updated = setAgentConfigValue(document, ['model'], 'новая')
    const text = serializeAgentConfig(updated)
    const parsed = parseAgentConfigText(text)

    expect(parsed).toMatchObject({
      model: 'новая',
      unknown_top: 'оставить',
      unknown_section: { value: 42 },
      features: { goals: true, unknown_feature: 'тоже оставить' },
    })
    // Форма сохраняет документ без комментариев исходного файла.
    expect(text).not.toContain('#')
  })

  it('принимает несколько провайдеров, проекты и правила скилов', () => {
    const document = validateAgentConfigDocument({
      model_providers: {
        polza: agentConfigSchema.collections[0]?.presets?.[0]?.values,
        local: { name: 'LM Studio', base_url: 'http://localhost:1234/v1' },
      },
      projects: { '/work/project': { trust_level: 'trusted' } },
      skills: {
        include_instructions: true,
        config: [
          { path: '/skills/a/SKILL.md', enabled: true },
          { name: 'review', enabled: false },
        ],
      },
      sandbox_workspace_write: {
        network_access: true,
        writable_roots: ['/tmp'],
      },
    })

    expect(document.model_providers).toMatchObject({
      polza: { env_key: 'POLZA_API_KEY' },
      local: { base_url: 'http://localhost:1234/v1' },
    })
  })

  it('сообщает о неверном значении выбора и числе', () => {
    expect(() =>
      validateAgentConfigDocument({
        model_reasoning_effort: 'ultra',
        project_doc_max_bytes: 'много',
        web_search: 'sometimes',
      }),
    ).toThrow(AgentConfigError)

    try {
      validateAgentConfigDocument({
        model_reasoning_effort: 'ultra',
        project_doc_max_bytes: 'много',
      })
      throw new Error('Ожидалась ошибка валидации')
    } catch (error) {
      expect(error).toBeInstanceOf(AgentConfigError)
      const issues = (error as AgentConfigError).issues.join('\n')
      expect(issues).toContain('model_reasoning_effort')
      expect(issues).toContain('project_doc_max_bytes')
    }
  })

  it('отклоняет секцию вместо таблицы и битый TOML', () => {
    expect(() => validateAgentConfigDocument({ features: 'включены' })).toThrow(
      AgentConfigError,
    )
    expect(() =>
      validateAgentConfigDocument({ model_providers: ['polza'] }),
    ).toThrow(AgentConfigError)
    expect(() => parseAgentConfigText('model = ')).toThrow(AgentConfigError)
  })

  it('отдаёт описание секций, полей и пресет Polza', () => {
    const groups = agentConfigSchema.groups.map((group) => group.id)
    const collections = agentConfigSchema.collections.map(
      (collection) => collection.id,
    )

    expect(groups).toEqual(['model', 'general', 'access', 'tools', 'skills'])
    expect(collections).toEqual([
      'model_providers',
      'projects',
      'skills_config',
    ])
    expect(agentConfigSchema.collections[0]?.presets?.[0]).toMatchObject({
      id: 'polza',
      values: {
        name: 'Polza.ai',
        base_url: 'https://polza.ai/api/v1/',
        env_key: 'POLZA_API_KEY',
      },
    })
  })
})
