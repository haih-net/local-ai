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
      web_search: 'live',
      skills: { include_instructions: true },
      features: { omit_skill_descriptions: false },
      tools: { experimental_request_user_input: { enabled: true } },
      model_providers: {
        polza: {
          base_url: 'https://polza.ai/api/v1/',
          env_key: 'POLZA_API_KEY',
        },
      },
    })
  })

  it('отключает проектные AGENTS.md в шаблоне нового агента', () => {
    const document = parseAgentConfigText(defaultAgentConfigText)

    expect(document.project_doc_max_bytes).toBe(0)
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
