// @vitest-environment node

import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'

import type { AgentAdapterEvent } from '@local-ai/plugin-contracts/server'

import { OpenAiCompatibleAdapter } from './OpenAiCompatibleAdapter'

/** Запускает локальную тестовую подмену OpenAI-совместимого сервиса. */
async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as AddressInfo
  return `http://127.0.0.1:${address.port}`
}

/** Закрывает локальный сервер после каждого сценария. */
async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error === undefined ? resolve() : reject(error)))
  })
}

/** Формирует один SSE-кадр data из JSON-полезной нагрузки. */
function sseLine(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`
}

/** Читает тело входящего HTTP-запроса как UTF-8. */
async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Читает JSON-тело запроса провайдера; пустое тело даёт пустой объект. */
async function readJsonBody(
  request: IncomingMessage,
): Promise<Record<string, unknown>> {
  const text = await readBody(request)
  return text.length === 0 ? {} : (JSON.parse(text) as Record<string, unknown>)
}

/** Собирает SSE-поток с репликой, finish_reason и необязательным блоком usage. */
function textStream(usage?: unknown): string {
  const lines = [
    sseLine({ choices: [{ delta: { content: 'Ответ' } }] }),
    sseLine({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
  ]

  if (usage !== undefined) {
    lines.push(sseLine({ choices: [], usage }))
  }
  lines.push('data: [DONE]\n\n')
  return lines.join('')
}

/** Отвечает JSON-ошибкой на запрос каталога моделей. */
function rejectCatalog(response: ServerResponse, status = 404): void {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end('{"error":{"message":"catalog is not available"}}')
}

/** Отдаёт готовый JSON каталога моделей. */
function sendCatalog(response: ServerResponse, payload: unknown): void {
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(JSON.stringify(payload))
}

const input = (
  baseUrl: string,
  prompt = 'Проверь',
  providerId = 'openrouter',
) => ({
  turnId: 'turn-1',
  providerId,
  prompt,
  config: { model: 'test-model', baseUrl },
})

describe('OpenAiCompatibleAdapter', () => {
  it('собирает потоковый SSE-ответ с разорванным UTF-8 и передаёт ключ из окружения', async () => {
    const previousKey = process.env.OPENROUTER_API_KEY
    process.env.OPENROUTER_API_KEY = 'test-secret'
    let authorization: string | undefined
    let requestBody: unknown
    const server = createServer(async (request, response) => {
      const body = await readBody(request)
      if (body.length === 0) {
        rejectCatalog(response)
        return
      }
      authorization = request.headers.authorization
      requestBody = JSON.parse(body)
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      const payload = Buffer.from(
        [
          'data: {"choices":[{"delta":{"content":"При"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"вет"},"finish_reason":null}]}\n\n',
          'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
          'data: [DONE]\n\n',
        ].join(''),
      )

      const splitAt = payload.indexOf(Buffer.from('При')) + 1
      response.write(payload.subarray(0, splitAt))
      await new Promise((resolve) => setTimeout(resolve, 10))
      response.end(payload.subarray(splitAt))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Привет',
      })
      expect(authorization).toBe('Bearer test-secret')
      expect(requestBody).toEqual({
        model: 'test-model',
        stream: true,
        stream_options: { include_usage: true },
        messages: [{ role: 'user', content: 'Проверь' }],
      })
      expect(events).toEqual([
        { type: 'turn_started', turnId: 'turn-1', status: 'inProgress' },
        {
          type: 'assistant_delta',
          text: 'При',
          turnId: 'turn-1',
          itemId: 'assistant-message',
          itemType: 'agentMessage',
        },
        {
          type: 'assistant_delta',
          text: 'вет',
          turnId: 'turn-1',
          itemId: 'assistant-message',
          itemType: 'agentMessage',
        },
        {
          type: 'assistant_message',
          text: 'Привет',
          turnId: 'turn-1',
          itemId: 'assistant-message',
          itemType: 'agentMessage',
        },
        { type: 'turn_completed', turnId: 'turn-1', status: 'completed' },
      ])
    } finally {
      await close(server)
      if (previousKey === undefined) {
        delete process.env.OPENROUTER_API_KEY
      } else {
        process.env.OPENROUTER_API_KEY = previousKey
      }
    }
  })

  it('классифицирует повреждённый поток как protocol_error', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end('data: {не json}\n\n')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'protocol_error' },
      })
    } finally {
      await close(server)
    }
  })

  it('скрывает токен в диагностике ошибки авторизации', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(401, { 'content-type': 'text/plain' })
      response.end('rejected Bearer sk-secret-token')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      const result = await handle.completion

      expect(result).toMatchObject({
        status: 'failed',
        error: { code: 'adapter_error' },
      })
      expect(JSON.stringify(result)).toContain('[REDACTED]')
      expect(JSON.stringify(result)).not.toContain('sk-secret-token')
    } finally {
      await close(server)
    }
  })

  it('прерывает сетевое чтение по команде отмены', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.write('data: {"choices":[{"delta":{"content":"часть"}}]}\n\n')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await handle.cancel()

      await expect(handle.completion).resolves.toEqual({ status: 'cancelled' })
    } finally {
      server.closeAllConnections()
      await close(server)
    }
  })
  it('публикует вызов инструмента из потока и сообщает о несовместимости', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        [
          sseLine({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_1',
                      type: 'function',
                      function: { name: 'get_weather', arguments: '{"city":' },
                    },
                  ],
                },
              },
            ],
          }),
          sseLine({
            choices: [
              {
                delta: {
                  tool_calls: [
                    { index: 0, function: { arguments: '"Москва"}' } },
                  ],
                },
              },
            ],
          }),
          sseLine({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }),
          'data: [DONE]\n\n',
        ].join(''),
      )
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'unsupported_action' },
      })
      expect(events).toContainEqual({
        type: 'tool_call',
        toolCallId: 'call_1',
        name: 'get_weather',
        input: { city: 'Москва' },
        turnId: 'turn-1',
        itemType: 'function',
      })
    } finally {
      await close(server)
    }
  })

  it('сохраняет сырые аргументы инструмента при некорректном JSON', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        [
          sseLine({
            choices: [
              {
                delta: {
                  tool_calls: [
                    {
                      index: 0,
                      id: 'call_raw',
                      function: { name: 'shell', arguments: '{не json' },
                    },
                  ],
                },
              },
            ],
          }),
          sseLine({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }),
        ].join(''),
      )
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'unsupported_action' },
      })
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'tool_call',
          toolCallId: 'call_raw',
          name: 'shell',
          input: '{не json',
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('сообщает limit_exceeded при обрезке ответа по лимиту токенов', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        [
          sseLine({ choices: [{ delta: { content: 'Часть' } }] }),
          sseLine({ choices: [{ delta: {}, finish_reason: 'length' }] }),
          'data: [DONE]\n\n',
        ].join(''),
      )
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'limit_exceeded' },
      })
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'assistant_message',
          text: 'Часть',
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('классифицирует отказ фильтра контента как ошибку адаптера', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        sseLine({ choices: [{ delta: {}, finish_reason: 'content_filter' }] }),
      )
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'adapter_error' },
      })
    } finally {
      await close(server)
    }
  })

  it('классифицирует обрыв потока как недоступность провайдера', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.write(sseLine({ choices: [{ delta: { content: 'начало' } }] }))
      setTimeout(() => response.destroy(), 10)
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'provider_unavailable' },
      })
    } finally {
      server.closeAllConnections()
      await close(server)
    }
  })

  it('требует finish_reason в завершённом потоке', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(sseLine({ choices: [{ delta: { content: 'без конца' } }] }))
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'protocol_error' },
      })
    } finally {
      await close(server)
    }
  })

  it('отклоняет chunk с неверной структурой как protocol_error', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end('data: {"choices":{}}\n\n')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'protocol_error' },
      })
    } finally {
      await close(server)
    }
  })

  it('превращает ошибку провайдера в потоке в adapter_error с диагностикой', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        sseLine({
          error: { message: 'quota exceeded for sk-stream-token' },
        }),
      )
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      const result = await handle.completion

      expect(result).toMatchObject({
        status: 'failed',
        error: {
          code: 'adapter_error',
          message: 'Провайдер вернул ошибку в потоке',
        },
      })
      expect(JSON.stringify(result)).toContain('quota exceeded')
      expect(JSON.stringify(result)).not.toContain('sk-stream-token')
    } finally {
      await close(server)
    }
  })

  it('прерывает поток, превысивший лимит размера ответа', async () => {
    const server = createServer((_request, response) => {
      response.on('error', () => undefined)
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      const chunk = sseLine({
        choices: [{ delta: { content: 'a'.repeat(1_000) } }],
      })

      for (let index = 0; index < 1_200; index += 1) {
        response.write(chunk)
      }
      response.end('data: [DONE]\n\n')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'limit_exceeded' },
      })
    } finally {
      server.closeAllConnections()
      await close(server)
    }
  })
  it('публикует token_usage для чанка usage с пустым choices до turn_completed', async () => {
    const usage = {
      prompt_tokens: 100,
      completion_tokens: 20,
      total_tokens: 120,
    }

    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream(usage))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      const expectedUsage = {
        inputTokens: 100,
        cachedInputTokens: 0,
        outputTokens: 20,
        totalTokens: 120,
      }

      expect(events.filter((event) => event.type === 'token_usage')).toEqual([
        {
          type: 'token_usage',
          turnId: 'turn-1',
          turn: expectedUsage,
          step: expectedUsage,
          context: { tokens: 100, window: null, estimated: false },
        },
      ])
      expect(events.map((event) => event.type)).toEqual([
        'turn_started',
        'assistant_delta',
        'assistant_message',
        'token_usage',
        'turn_completed',
      ])
    } finally {
      await close(server)
    }
  })

  it('разбирает usage из чанка без choices', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        [
          sseLine({ choices: [{ delta: { content: 'Ответ' } }] }),
          sseLine({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
          sseLine({ usage: { prompt_tokens: 10, completion_tokens: 5 } }),
          'data: [DONE]\n\n',
        ].join(''),
      )
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      expect(events).toContainEqual({
        type: 'token_usage',
        turnId: 'turn-1',
        turn: {
          inputTokens: 10,
          cachedInputTokens: 0,
          outputTokens: 5,
          totalTokens: 15,
        },
        step: {
          inputTokens: 10,
          cachedInputTokens: 0,
          outputTokens: 5,
          totalTokens: 15,
        },
        context: { tokens: 10, window: null, estimated: false },
      })
    } finally {
      await close(server)
    }
  })

  it('считает чанк без choices и без usage протокольной ошибкой', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(
        [
          sseLine({ choices: [{ delta: { content: 'Часть' } }] }),
          sseLine({ id: 'chunk-without-choices' }),
          'data: [DONE]\n\n',
        ].join(''),
      )
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'protocol_error' },
      })
    } finally {
      await close(server)
    }
  })

  it('маппит поля usage и сохраняет total_tokens провайдера', async () => {
    const usage = {
      prompt_tokens: 120,
      completion_tokens: 30,
      total_tokens: 500,
      cache_write_input_tokens: 9,
      prompt_tokens_details: { cached_tokens: 40, cache_write_tokens: 7 },
      completion_tokens_details: { reasoning_tokens: 12 },
    }

    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream(usage))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(events).toContainEqual({
        type: 'token_usage',
        turnId: 'turn-1',
        turn: {
          inputTokens: 120,
          cachedInputTokens: 40,
          cacheWriteInputTokens: 9,
          outputTokens: 30,
          reasoningOutputTokens: 12,
          totalTokens: 500,
        },
        step: {
          inputTokens: 120,
          cachedInputTokens: 40,
          cacheWriteInputTokens: 9,
          outputTokens: 30,
          reasoningOutputTokens: 12,
          totalTokens: 500,
        },
        context: { tokens: 120, window: null, estimated: false },
      })
    } finally {
      await close(server)
    }
  })

  it('добивает totalTokens суммой и не добавляет отсутствующие поля', async () => {
    const usage = {
      prompt_tokens: 120,
      completion_tokens: 30,
      prompt_tokens_details: { cached_tokens: 40, cache_write_tokens: 7 },
    }

    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream(usage))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      const usageEvent = events.find((event) => event.type === 'token_usage')
      expect(usageEvent).toEqual({
        type: 'token_usage',
        turnId: 'turn-1',
        turn: {
          inputTokens: 120,
          cachedInputTokens: 40,
          cacheWriteInputTokens: 7,
          outputTokens: 30,
          totalTokens: 150,
        },
        step: {
          inputTokens: 120,
          cachedInputTokens: 40,
          cacheWriteInputTokens: 7,
          outputTokens: 30,
          totalTokens: 150,
        },
        context: { tokens: 120, window: null, estimated: false },
      })
    } finally {
      await close(server)
    }
  })

  it('не публикует token_usage, если провайдер не прислал usage', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream())
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      expect(events.some((event) => event.type === 'token_usage')).toBe(false)
    } finally {
      await close(server)
    }
  })

  it('повторяет запрос без stream_options, если провайдер отклонил параметр', async () => {
    const bodies: Record<string, unknown>[] = []
    const server = createServer(async (request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      const body = await readJsonBody(request)
      bodies.push(body)
      if ('stream_options' in body) {
        response.writeHead(400, { 'content-type': 'application/json' })
        response.end(
          '{"error":{"message":"Unrecognized request argument: stream_options"}}',
        )
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream())
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      expect(bodies).toEqual([
        {
          model: 'test-model',
          stream: true,
          stream_options: { include_usage: true },
          messages: [{ role: 'user', content: 'Проверь' }],
        },
        {
          model: 'test-model',
          stream: true,
          messages: [{ role: 'user', content: 'Проверь' }],
        },
      ])
      expect(events.some((event) => event.type === 'token_usage')).toBe(false)
    } finally {
      await close(server)
    }
  })

  it('не повторяет запрос при ошибке провайдера 5xx', async () => {
    let chatRequests = 0
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response)
        return
      }
      chatRequests += 1
      response.writeHead(502, { 'content-type': 'application/json' })
      response.end('{"error":{"message":"bad gateway"}}')
    })

    const baseUrl = `${await listen(server)}/v1`

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: () => undefined },
      )

      await expect(handle.completion).resolves.toMatchObject({
        status: 'failed',
        error: { code: 'adapter_error' },
      })
      expect(chatRequests).toBe(1)
    } finally {
      await close(server)
    }
  })

  it('берёт рабочее окно из каталога провайдера как 95% context_length', async () => {
    const previousKey = process.env.OPENROUTER_API_KEY
    process.env.OPENROUTER_API_KEY = 'test-secret'
    let catalogAuthorization: string | undefined
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        catalogAuthorization = request.headers.authorization
        sendCatalog(response, {
          data: [{ id: 'test-model', context_length: 131_072 }],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 1_000, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(catalogAuthorization).toBe('Bearer test-secret')
      expect(events).toContainEqual({
        type: 'token_usage',
        turnId: 'turn-1',
        turn: {
          inputTokens: 1_000,
          cachedInputTokens: 0,
          outputTokens: 10,
          totalTokens: 1_010,
        },
        step: {
          inputTokens: 1_000,
          cachedInputTokens: 0,
          outputTokens: 10,
          totalTokens: 1_010,
        },
        context: { tokens: 1_000, window: 124_518, estimated: false },
      })
    } finally {
      await close(server)
      if (previousKey === undefined) {
        delete process.env.OPENROUTER_API_KEY
      } else {
        process.env.OPENROUTER_API_KEY = previousKey
      }
    }
  })

  it('берёт окно Polza из top_provider.context_length, если верхнего поля нет', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        sendCatalog(response, {
          data: [
            {
              id: 'test-model',
              top_provider: { context_length: 200_000 },
              providers: [{ context_length: 100_000 }],
            },
          ],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 100, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl, 'Проверь', 'polza-ai'),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 100, window: 190_000, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('берёт окно Polza из providers[].context_length, если верхних полей нет', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        sendCatalog(response, {
          data: [
            {
              id: 'test-model',
              providers: [
                { name: 'first-provider' },
                { context_length: 64_000 },
              ],
            },
          ],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 100, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl, 'Проверь', 'polza-ai'),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 100, window: 60_800, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('оставляет window null, если модели нет в каталоге', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        sendCatalog(response, {
          data: [{ id: 'other-model', context_length: 100_000 }],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 100, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 100, window: null, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('оставляет window null, если каталог недоступен', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        rejectCatalog(response, 500)
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 100, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl),
        { emit: (event) => events.push(event) },
      )

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 100, window: null, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('кэширует окно модели между запросами одного адаптера', async () => {
    let catalogRequests = 0
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        catalogRequests += 1
        sendCatalog(response, {
          data: [{ id: 'test-model', context_length: 32_768 }],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 100, completion_tokens: 10 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []
    const adapter = new OpenAiCompatibleAdapter()

    try {
      for (let index = 0; index < 2; index += 1) {
        const handle = await adapter.execute(input(baseUrl), {
          emit: (event) => events.push(event),
        })

        await handle.completion
      }

      expect(catalogRequests).toBe(1)
      const usageEvents = events.filter((event) => event.type === 'token_usage')
      expect(usageEvents).toHaveLength(2)
      expect(usageEvents).toContainEqual(
        expect.objectContaining({
          context: { tokens: 100, window: 31_129, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('берёт окно LM Studio из native-каталога max_context_length', async () => {
    let catalogPath: string | undefined
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        catalogPath = request.url
        sendCatalog(response, { max_context_length: 32_768 })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 200, completion_tokens: 5 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl, 'Проверь', 'lm-studio'),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(catalogPath).toBe('/api/v0/models/test-model')
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 200, window: 31_129, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('берёт окно Ollama из /api/ps по имени модели', async () => {
    let catalogPath: string | undefined
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        catalogPath = request.url
        sendCatalog(response, {
          models: [
            {
              name: 'test-model:latest',
              model: 'test-model:latest',
              context_length: 8_192,
            },
          ],
        })
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 200, completion_tokens: 5 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter().execute(
        input(baseUrl, 'Проверь', 'ollama'),
        { emit: (event) => events.push(event) },
      )

      await handle.completion
      expect(catalogPath).toBe('/api/ps')
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 200, window: 7_782, estimated: false },
        }),
      )
    } finally {
      await close(server)
    }
  })

  it('не задерживает ход дольше таймаута каталога', async () => {
    const server = createServer((request, response) => {
      if (request.method === 'GET') {
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.end(textStream({ prompt_tokens: 5, completion_tokens: 1 }))
    })

    const baseUrl = `${await listen(server)}/v1`
    const events: AgentAdapterEvent[] = []

    try {
      const handle = await new OpenAiCompatibleAdapter({
        timeoutMs: 50,
      }).execute(input(baseUrl), { emit: (event) => events.push(event) })

      await expect(handle.completion).resolves.toEqual({
        status: 'succeeded',
        result: 'Ответ',
      })
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'token_usage',
          context: { tokens: 5, window: null, estimated: false },
        }),
      )
    } finally {
      server.closeAllConnections()
      await close(server)
    }
  })
})
