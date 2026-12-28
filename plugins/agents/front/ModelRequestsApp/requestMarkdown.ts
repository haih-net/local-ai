/** Максимальный уровень заголовка Markdown. */
const MAX_HEADING_LEVEL = 6

/** Ключи верхнего уровня, которые раскрываются отдельными разделами. */
const STRUCTURAL_KEYS = new Set(['input', 'messages', 'tools', 'instructions'])

/** Проверяет, что значение является JSON-объектом. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Оборачивает короткое значение в inline-код, экранируя разделитель таблиц. */
const inlineCode = (value: string): string => {
  const normalized = value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|')
  const runs = normalized.match(/`+/g) ?? []
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0)
  const fence = '`'.repeat(longest + 1)
  const padding = fence.length > 1 ? ' ' : ''

  return `${fence}${padding}${normalized}${padding}${fence}`
}

/** Оборачивает текст в блок кода с оградой, которой гарантированно нет внутри. */
const codeBlock = (text: string, language = 'text'): string => {
  const runs = text.match(/`+/g) ?? []
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0)
  const fence = '`'.repeat(Math.max(3, longest + 1))

  return `${fence}${language}\n${text}\n${fence}`
}

/** Понижает заголовки вложенного Markdown, не меняя содержимое блоков кода. */
export const demoteMarkdownHeadings = (
  text: string,
  levels: number,
): string => {
  let fence: { readonly char: string; readonly length: number } | undefined

  return text
    .split('\n')
    .map((line) => {
      const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/)

      if (fenceMatch !== null) {
        const marker = fenceMatch[1] ?? ''
        const tail = (fenceMatch[2] ?? '').trim()

        if (fence === undefined) {
          fence = { char: marker[0] ?? '`', length: marker.length }
        } else if (
          marker[0] === fence.char &&
          marker.length >= fence.length &&
          tail.length === 0
        ) {
          fence = undefined
        }

        return line
      }

      if (fence !== undefined) {
        return line
      }

      const headingMatch = line.match(/^(#{1,6})(\s+.*)$/)

      if (headingMatch === null) {
        return line
      }

      const sourceLevel = (headingMatch[1] ?? '').length
      const level = Math.min(MAX_HEADING_LEVEL, sourceLevel + levels)

      return `${'#'.repeat(level)}${headingMatch[2] ?? ''}`
    })
    .join('\n')
}

/** Извлекает текст из содержимого сообщения или вывода инструмента. */
const extractContentText = (content: unknown): string => {
  if (typeof content === 'string') {
    return content.trim()
  }

  if (!Array.isArray(content)) {
    return ''
  }

  const parts: string[] = []

  for (const part of content) {
    if (typeof part === 'string') {
      parts.push(part)
      continue
    }

    if (!isRecord(part)) {
      continue
    }

    if (typeof part.text === 'string' && part.text.length > 0) {
      parts.push(part.text)
      continue
    }

    if (typeof part.type === 'string') {
      parts.push(`*[${part.type}]*`)
    }
  }

  return parts.join('\n\n').trim()
}

/** Извлекает текст рассуждения модели из полей summary и content. */
const extractReasoningText = (item: Record<string, unknown>): string =>
  [extractContentText(item.summary), extractContentText(item.content)]
    .filter((part) => part.length > 0)
    .join('\n\n')

/** Превращает строку в читаемый JSON, если она является валидным JSON. */
const tryPrettyJson = (value: string): string | undefined => {
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return undefined
  }
}

/** Собирает краткое описание значения для таблицы параметров; сложные значения отдаёт отдельным блоком. */
const describeScalar = (value: unknown): string | undefined => {
  if (value === null) {
    return 'null'
  }

  if (typeof value === 'boolean') {
    return value ? 'да' : 'нет'
  }

  if (typeof value === 'number' || typeof value === 'bigint') {
    return String(value)
  }

  if (typeof value === 'string') {
    if (value.includes('\n') || value.length > 120) {
      return undefined
    }

    return inlineCode(value)
  }

  if (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'string' ||
        typeof item === 'number' ||
        typeof item === 'boolean',
    )
  ) {
    return inlineCode(JSON.stringify(value))
  }

  return undefined
}

/** Определяет, является ли элемент входа сообщением диалога. */
const isMessageItem = (item: Record<string, unknown>): boolean =>
  item.type === 'message' ||
  (item.type === undefined && typeof item.role === 'string')

/** Возвращает элементы входа запроса из формата Responses API или Chat Completions. */
const collectInputItems = (
  payload: Record<string, unknown>,
): readonly unknown[] => {
  if (typeof payload.input === 'string') {
    return [
      {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: payload.input }],
      },
    ]
  }

  if (Array.isArray(payload.input)) {
    return payload.input
  }

  if (Array.isArray(payload.messages)) {
    return payload.messages
  }

  return []
}

/** Форматирует раздел «Параметры запроса» из полей верхнего уровня. */
const formatParams = (payload: Record<string, unknown>): string => {
  const rows: string[] = []
  const extraBlocks: string[] = []

  for (const [key, value] of Object.entries(payload)) {
    if (STRUCTURAL_KEYS.has(key)) {
      continue
    }

    const scalar = describeScalar(value)

    if (scalar !== undefined) {
      rows.push(`| ${inlineCode(key)} | ${scalar} |`)
      continue
    }

    extraBlocks.push(
      `### ${inlineCode(key)}\n\n${codeBlock(JSON.stringify(value, null, 2), 'json')}`,
    )
  }

  if (rows.length === 0 && extraBlocks.length === 0) {
    return ''
  }

  const parts = ['## Параметры запроса']

  if (rows.length > 0) {
    parts.push(['| Параметр | Значение |', '| --- | --- |', ...rows].join('\n'))
  }

  parts.push(...extraBlocks)
  return parts.join('\n\n')
}

/** Форматирует раздел «Общие инструкции» из инструкций и системных сообщений. */
const formatInstructions = (
  instructions: unknown,
  input: readonly unknown[],
): string => {
  const blocks: string[] = []

  if (typeof instructions === 'string' && instructions.trim().length > 0) {
    blocks.push(
      `### Общая инструкция\n\n${demoteMarkdownHeadings(instructions.trim(), 3)}`,
    )
  }

  let position = 0

  for (const item of input) {
    if (
      !isRecord(item) ||
      !isMessageItem(item) ||
      (item.role !== 'developer' && item.role !== 'system')
    ) {
      continue
    }

    position += 1
    const text = extractContentText(item.content)
    const role = typeof item.role === 'string' ? item.role : 'developer'

    blocks.push(
      `### Инструкция ${position} (${role})\n\n${
        text.length > 0
          ? demoteMarkdownHeadings(text, 3)
          : '*Текст инструкции не передан.*'
      }`,
    )
  }

  if (blocks.length === 0) {
    return ''
  }

  return ['## Общие инструкции', ...blocks].join('\n\n')
}

/** Форматирует раздел «Диалог» из сообщений пользователя и ассистента. */
const formatDialog = (input: readonly unknown[]): string => {
  const blocks: string[] = []

  for (const item of input) {
    if (
      !isRecord(item) ||
      !isMessageItem(item) ||
      (item.role !== 'user' && item.role !== 'assistant')
    ) {
      continue
    }

    const text = extractContentText(item.content)
    const label = item.role === 'user' ? 'Пользователь' : 'Ассистент'

    blocks.push(
      `### ${label}\n\n${
        text.length > 0
          ? demoteMarkdownHeadings(text, 3)
          : '*Пустое сообщение.*'
      }`,
    )
  }

  if (blocks.length === 0) {
    return ''
  }

  return ['## Диалог', ...blocks].join('\n\n')
}

/** Форматирует описание одного инструмента с вложенными инструментами и схемой параметров. */
const formatToolDefinition = (
  tool: unknown,
  level: number,
): string | undefined => {
  if (!isRecord(tool)) {
    return undefined
  }

  const definition = isRecord(tool.function)
    ? { ...tool.function, type: tool.type }
    : tool

  const name =
    typeof definition.name === 'string'
      ? definition.name
      : typeof definition.type === 'string'
        ? definition.type
        : 'tool'

  const headingLevel = Math.min(MAX_HEADING_LEVEL, level)
  const lines: string[] = [`${'#'.repeat(headingLevel)} ${inlineCode(name)}`]
  const meta: string[] = []

  if (typeof definition.type === 'string') {
    meta.push(`**Тип:** ${inlineCode(definition.type)}`)
  }

  if (definition.strict === true) {
    meta.push('**Строгий режим:** да')
  }

  if (meta.length > 0) {
    lines.push(meta.join(' · '))
  }

  if (
    typeof definition.description === 'string' &&
    definition.description.trim().length > 0
  ) {
    lines.push(demoteMarkdownHeadings(definition.description.trim(), 3))
  }

  const nestedTools = Array.isArray(definition.tools) ? definition.tools : []

  if (nestedTools.length > 0) {
    for (const nested of nestedTools) {
      const nestedBlock = formatToolDefinition(nested, level + 1)

      if (nestedBlock !== undefined) {
        lines.push(nestedBlock)
      }
    }
  } else if (definition.parameters !== undefined) {
    lines.push(
      `**Параметры:**\n\n${codeBlock(JSON.stringify(definition.parameters, null, 2), 'json')}`,
    )
  }

  const rest = { ...definition }
  delete rest.type
  delete rest.name
  delete rest.description
  delete rest.strict
  delete rest.tools
  delete rest.parameters

  if (Object.keys(rest).length > 0) {
    lines.push(
      `**Свойства:**\n\n${codeBlock(JSON.stringify(rest, null, 2), 'json')}`,
    )
  }

  return lines.join('\n\n')
}

/** Форматирует раздел «Доступные инструменты» из определений tools. */
const formatTools = (tools: readonly unknown[]): string => {
  const blocks: string[] = []

  for (const tool of tools) {
    const block = formatToolDefinition(tool, 3)

    if (block !== undefined) {
      blocks.push(block)
    }
  }

  if (blocks.length === 0) {
    return ''
  }

  return ['## Доступные инструменты', ...blocks].join('\n\n')
}

/** Форматирует вызов инструмента с аргументами. */
const formatToolCall = (item: Record<string, unknown>): string => {
  const name = typeof item.name === 'string' ? item.name : undefined
  const callId = typeof item.call_id === 'string' ? item.call_id : undefined
  const meta: string[] = []

  if (callId !== undefined) {
    meta.push(`**call_id:** ${inlineCode(callId)}`)
  }

  if (typeof item.status === 'string') {
    meta.push(`**Статус:** ${inlineCode(item.status)}`)
  }

  const lines = [
    `### Вызов инструмента${name === undefined ? '' : ` ${inlineCode(name)}`}`,
  ]

  if (meta.length > 0) {
    lines.push(meta.join(' · '))
  }

  const rawArguments = item.arguments ?? item.input

  if (typeof rawArguments === 'string') {
    const pretty = tryPrettyJson(rawArguments)

    lines.push(
      `**Аргументы:**\n\n${
        pretty === undefined
          ? codeBlock(rawArguments, 'text')
          : codeBlock(pretty, 'json')
      }`,
    )
  } else if (rawArguments !== undefined) {
    lines.push(
      `**Аргументы:**\n\n${codeBlock(JSON.stringify(rawArguments, null, 2), 'json')}`,
    )
  }

  return lines.join('\n\n')
}

/** Форматирует результат работы инструмента. */
const formatToolOutput = (
  item: Record<string, unknown>,
  callNames: ReadonlyMap<string, string>,
): string => {
  const callId = typeof item.call_id === 'string' ? item.call_id : undefined
  const output = item.output ?? item.content
  const name = callId === undefined ? undefined : callNames.get(callId)
  const title =
    name === undefined
      ? '### Результат инструмента'
      : `### Результат инструмента ${inlineCode(name)}`

  const lines = [title]

  if (callId !== undefined) {
    lines.push(`**call_id:** ${inlineCode(callId)}`)
  }

  if (typeof output === 'string') {
    lines.push(codeBlock(output, 'text'))
  } else {
    const text = extractContentText(output)

    lines.push(
      text.length > 0
        ? text
        : codeBlock(JSON.stringify(output, null, 2), 'json'),
    )
  }

  return lines.join('\n\n')
}

/** Форматирует раздел с вызовами инструментов, рассуждениями и непонятными элементами. */
const formatCalls = (input: readonly unknown[]): string => {
  const callNames = new Map<string, string>()
  const blocks: string[] = []

  for (const item of input) {
    if (!isRecord(item)) {
      continue
    }

    if (isMessageItem(item)) {
      if (item.role === 'tool') {
        blocks.push(formatToolOutput(item, callNames))
      }
      continue
    }

    if (item.type === 'reasoning') {
      const text = extractReasoningText(item)
      blocks.push(
        `### Рассуждение модели\n\n${
          text.length > 0
            ? demoteMarkdownHeadings(text, 3)
            : '*Текст рассуждения не передан.*'
        }`,
      )
      continue
    }

    if (item.type === 'function_call' || item.type === 'custom_tool_call') {
      if (typeof item.call_id === 'string' && typeof item.name === 'string') {
        callNames.set(item.call_id, item.name)
      }
      blocks.push(formatToolCall(item))
      continue
    }

    if (
      item.type === 'function_call_output' ||
      item.type === 'custom_tool_call_output'
    ) {
      blocks.push(formatToolOutput(item, callNames))
      continue
    }

    const type = typeof item.type === 'string' ? item.type : 'unknown'
    blocks.push(
      `### Элемент входа ${inlineCode(type)}\n\n${codeBlock(JSON.stringify(item, null, 2), 'json')}`,
    )
  }

  if (blocks.length === 0) {
    return ''
  }

  return ['## Вызовы инструментов и рассуждения', ...blocks].join('\n\n')
}

/** Показывает исходный текст, если тело запроса не удалось разобрать как JSON. */
const formatUnreadable = (body: string): string =>
  [
    '# Запрос к модели',
    'Тело запроса не удалось разобрать как JSON — показан исходный текст.',
    codeBlock(body, 'text'),
  ].join('\n\n')

/** Превращает сырое тело запроса к модели в читабельный Markdown-документ. */
export function formatModelRequestMarkdown(body: string): string {
  let parsed: unknown

  try {
    parsed = JSON.parse(body)
  } catch {
    return formatUnreadable(body)
  }

  if (!isRecord(parsed)) {
    return formatUnreadable(body)
  }

  const input = collectInputItems(parsed)
  const tools = Array.isArray(parsed.tools) ? parsed.tools : []
  const blocks: string[] = ['# Запрос к модели']
  const params = formatParams(parsed)
  const instructions = formatInstructions(parsed.instructions, input)
  const dialog = formatDialog(input)
  const toolDefinitions = formatTools(tools)
  const calls = formatCalls(input)

  for (const block of [params, instructions, dialog, toolDefinitions, calls]) {
    if (block.length > 0) {
      blocks.push(block)
    }
  }

  return blocks.join('\n\n')
}
