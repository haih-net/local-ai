import { describe, expect, it } from 'vitest'

import {
  demoteMarkdownHeadings,
  formatModelRequestMarkdown,
} from './requestMarkdown'

const responsesRequest = JSON.stringify({
  model: 'deepseek/deepseek-v4.1-flash-1214',
  stream: true,
  tool_choice: 'auto',
  reasoning: { effort: 'medium', summary: 'auto' },
  input: [
    {
      type: 'message',
      role: 'developer',
      content: [
        {
          type: 'input_text',
          text: 'Ты — бизнес-аналитик.\n\n## Где что лежит\n\n- Проект\n- Правила',
        },
      ],
    },
    {
      type: 'message',
      role: 'user',
      content: [{ type: 'input_text', text: 'Привет' }],
    },
    {
      type: 'message',
      role: 'assistant',
      content: [{ type: 'output_text', text: 'Здравствуйте' }],
    },
    {
      type: 'reasoning',
      summary: [],
      content: [{ type: 'reasoning_text', text: 'Проверю задачи.' }],
    },
    {
      type: 'function_call',
      name: 'exec_command',
      arguments: '{"cmd":"tasks mine ba"}',
      call_id: 'call-1',
      status: 'completed',
    },
    {
      type: 'function_call_output',
      call_id: 'call-1',
      output: 'Chunk ID: 1\n040 in_progress ba',
    },
  ],
  tools: [
    {
      type: 'function',
      name: 'exec_command',
      description: 'Runs a command in a PTY.',
      strict: true,
      parameters: { type: 'object', properties: { cmd: { type: 'string' } } },
    },
    {
      type: 'namespace',
      name: 'multi_agent_v1',
      description: 'Tools for sub-agents.',
      tools: [
        {
          type: 'function',
          name: 'close_agent',
          description: 'Close an agent.',
          parameters: { type: 'object', properties: {} },
        },
      ],
    },
    {
      type: 'web_search',
      external_web_access: true,
    },
  ],
})

const nonJsonBody = 'не json, а текст'

describe('formatModelRequestMarkdown', () => {
  it('раскладывает запрос Responses API на разделы', () => {
    const markdown = formatModelRequestMarkdown(responsesRequest)

    expect(markdown).toContain('# Запрос к модели')
    expect(markdown).toContain('## Параметры запроса')
    expect(markdown).toContain(
      '| `model` | `deepseek/deepseek-v4.1-flash-1214` |',
    )
    expect(markdown).toContain('| `stream` | да |')
    expect(markdown).toContain('| `tool_choice` | `auto` |')
    expect(markdown).toContain('### `reasoning`')
    expect(markdown).toContain('"effort": "medium"')
    expect(markdown).toContain('## Общие инструкции')
    expect(markdown).toContain('### Инструкция 1 (developer)')
    expect(markdown).toContain('Ты — бизнес-аналитик.')
    expect(markdown).toContain('## Диалог')
    expect(markdown).toContain('### Пользователь')
    expect(markdown).toContain('Привет')
    expect(markdown).toContain('### Ассистент')
    expect(markdown).toContain('Здравствуйте')
    expect(markdown).toContain('## Доступные инструменты')
    expect(markdown).toContain('### `exec_command`')
    expect(markdown).toContain('**Строгий режим:** да')
    expect(markdown).toContain('**Параметры:**')
    expect(markdown).toContain('### `multi_agent_v1`')
    expect(markdown).toContain('#### `close_agent`')
    expect(markdown).toContain('### `web_search`')
    expect(markdown).toContain('## Вызовы инструментов и рассуждения')
    expect(markdown).toContain('### Рассуждение модели')
    expect(markdown).toContain('Проверю задачи.')
    expect(markdown).toContain('### Вызов инструмента `exec_command`')
    expect(markdown).toContain('"cmd": "tasks mine ba"')
    expect(markdown).toContain('### Результат инструмента `exec_command`')
    expect(markdown).toContain('Chunk ID: 1')
  })

  it('понижает заголовки вложенного Markdown в инструкциях и сообщениях', () => {
    const markdown = formatModelRequestMarkdown(responsesRequest)

    expect(markdown).toContain('##### Где что лежит')
  })

  it('разбирает сообщения в формате Chat Completions', () => {
    const markdown = formatModelRequestMarkdown(
      JSON.stringify({
        model: 'gpt-5',
        messages: [
          { role: 'system', content: 'Отвечай кратко' },
          { role: 'user', content: 'Привет' },
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'shell',
              description: 'Выполняет команду',
              parameters: { type: 'object' },
            },
          },
        ],
      }),
    )

    expect(markdown).toContain('### Инструкция 1 (system)')
    expect(markdown).toContain('Отвечай кратко')
    expect(markdown).toContain('### Пользователь')
    expect(markdown).toContain('### `shell`')
    expect(markdown).toContain('Выполняет команду')
  })

  it('показывает исходный текст, если тело не является JSON', () => {
    const markdown = formatModelRequestMarkdown(nonJsonBody)

    expect(markdown).toContain('Тело запроса не удалось разобрать как JSON')
    expect(markdown).toContain(nonJsonBody)
  })

  it('не трогает заголовки внутри блоков кода при понижении', () => {
    const source =
      '## Заголовок\n\n```bash\n# комментарий\n```\n\n### Ещё заголовок'

    expect(demoteMarkdownHeadings(source, 3)).toBe(
      '##### Заголовок\n\n```bash\n# комментарий\n```\n\n###### Ещё заголовок',
    )
  })
})
