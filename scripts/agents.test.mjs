import { describe, expect, it } from 'vitest'

import {
  CliError,
  graphqlUrl,
  parseArgs,
  resolveAgent,
  runCli,
} from '../.codex/skills/agents/scripts/agents.mjs'

/** Агенты компании для проверок резолва и вывода. */
const AGENTS = [
  {
    id: 'a1',
    name: 'Tech Lead',
    configName: 'Основная конфигурация',
    configFolder: '.codex',
  },
  {
    id: 'a2',
    name: 'Бэкенд-программист',
    configName: 'Основная конфигурация',
    configFolder: '.codex',
  },
  {
    id: 'a3',
    name: 'CTO',
    configName: 'Основная конфигурация',
    configFolder: '.codex',
  },
  {
    id: 'a4',
    name: 'Фронтенд-программист',
    configName: 'Основная конфигурация',
    configFolder: '.codex',
  },
]

/**
 * Подменяет fetch: отвечает списком агентов на query и сообщением на mutation.
 * @param {{ reply?: Record<string, unknown>, errors?: Array<{ message: string }> }} [options]
 * @returns {{ fetchImpl: typeof fetch, requests: Array<Record<string, unknown>> }}
 */
function makeFetch(options = {}) {
  /** @type {Array<Record<string, unknown>>} */
  const requests = []
  /** @type {typeof fetch} */
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(/** @type {string} */ (init.body))
    requests.push(body)
    if (options.errors !== undefined) {
      return new globalThis.Response(
        JSON.stringify({ errors: options.errors }),
        {
          status: 200,
        },
      )
    }
    const data = body.query.includes('sendAgentMessage')
      ? { sendAgentMessage: options.reply }
      : { agents: AGENTS }
    return new globalThis.Response(JSON.stringify({ data }), { status: 200 })
  }
  return { fetchImpl, requests }
}

/**
 * Запускает CLI с перехваченным выводом.
 * @param {string[]} argv
 * @param {Parameters<typeof runCli>[1]} [options]
 * @returns {Promise<{ code: number, out: string[], err: string[] }>}
 */
async function run(argv, options = {}) {
  const out = []
  const err = []
  const code = await runCli(argv, {
    ...options,
    stdout: (line) => out.push(line),
    stderr: (line) => err.push(line),
  })
  return { code, out, err }
}

describe('parseArgs', () => {
  it('разбирает позиционные аргументы и булев флаг', () => {
    const parsed = parseArgs(['list', '--json'], { '--json': 'boolean' })
    expect(parsed.positionals).toEqual(['list'])
    expect(parsed.flags).toEqual({ '--json': true })
    expect(parsed.errors).toEqual([])
  })

  it('берёт значение строкового флага из следующего аргумента и через знак равенства', () => {
    const spec = { '--conversation': 'string' }
    expect(parseArgs(['send', '--conversation', 'c1', 'текст'], spec)).toEqual({
      positionals: ['send', 'текст'],
      flags: { '--conversation': 'c1' },
      errors: [],
    })
    expect(parseArgs(['send', '--conversation=c2'], spec).flags).toEqual({
      '--conversation': 'c2',
    })
  })

  it('сообщает о неизвестном флаге, лишнем значении и пропущенном значении', () => {
    const spec = { '--json': 'boolean', '--session': 'string' }
    expect(parseArgs(['--bogus', 'x'], spec).errors).toEqual([
      'неизвестный параметр: --bogus',
    ])
    expect(parseArgs(['--json=1'], spec).errors).toEqual([
      'параметр --json не принимает значение',
    ])
    expect(parseArgs(['--session'], spec).errors).toEqual([
      'параметр --session требует значение',
    ])
  })
})

describe('resolveAgent', () => {
  it('находит агента по точному id', () => {
    expect(resolveAgent(AGENTS, 'a3').name).toBe('CTO')
  })

  it('находит агента по точному имени без учёта регистра, ё и знаков', () => {
    expect(resolveAgent(AGENTS, 'tech lead').id).toBe('a1')
    expect(resolveAgent(AGENTS, 'бэкенд программист').id).toBe('a2')
  })

  it('находит единственного агента по вхождению подстроки', () => {
    expect(resolveAgent(AGENTS, 'фронтенд').id).toBe('a4')
  })

  it('перечисляет агентов, если получатель не найден', () => {
    expect(() => resolveAgent(AGENTS, 'нет такого')).toThrow(CliError)
    expect(() => resolveAgent(AGENTS, 'нет такого')).toThrow(
      /не найден.*Tech Lead \(a1\)/s,
    )
  })

  it('перечисляет совпадения, если под запрос подходит несколько агентов', () => {
    expect(() => resolveAgent(AGENTS, 'программист')).toThrow(
      /нескольким агентам.*Бэкенд-программист \(a2\).*Фронтенд-программист \(a4\)/s,
    )
  })
})

describe('graphqlUrl', () => {
  it('использует PORT или 3000 по умолчанию', () => {
    expect(graphqlUrl({})).toBe('http://127.0.0.1:3000/api/graphql')
    expect(graphqlUrl({ PORT: '4000' })).toBe(
      'http://127.0.0.1:4000/api/graphql',
    )
  })

  it('отклоняет некорректный PORT', () => {
    expect(() => graphqlUrl({ PORT: 'abc' })).toThrow(/Некорректный PORT/)
    expect(() => graphqlUrl({ PORT: '0' })).toThrow(/Некорректный PORT/)
  })
})

describe('agents CLI', () => {
  it('whoami печатает id и имя из окружения процесса Codex', async () => {
    const result = await run(['whoami'], {
      env: {
        LOCAL_AI_AGENT_ID: 'a2',
        LOCAL_AI_AGENT_NAME: 'Бэкенд-программист',
      },
    })
    expect(result.code).toBe(0)
    expect(result.out.join('\n')).toContain('a2')
    expect(result.out.join('\n')).toContain('Бэкенд-программист')
  })

  it('whoami завершается с кодом 1 без переменных Codex', async () => {
    const result = await run(['whoami'], { env: {} })
    expect(result.code).toBe(1)
    expect(result.err.join('\n')).toMatch(/LOCAL_AI_AGENT_ID/)
  })

  it('list печатает имя, id и конфигурацию, а с --json — массив агентов', async () => {
    const { fetchImpl } = makeFetch()
    const text = await run(['list'], { fetchImpl, env: {} })
    expect(text.code).toBe(0)
    expect(text.out.join('\n')).toContain(
      'Tech Lead — a1 — Основная конфигурация (.codex)',
    )

    const json = await run(['list', '--json'], { fetchImpl, env: {} })
    expect(json.code).toBe(0)
    expect(JSON.parse(json.out.join('\n'))).toEqual(AGENTS)
  })

  it('send резолвит имя, передаёт agentId и печатает ответ с id вызова', async () => {
    const reply = {
      content: 'ок',
      agentId: 'a1',
      invocationId: 'i1',
      conversationId: 'c1',
      sessionId: 's1',
    }
    const { fetchImpl, requests } = makeFetch({ reply })
    const result = await run(
      ['send', 'Tech Lead', 'ок', '--conversation', 'c9'],
      {
        fetchImpl,
        env: {},
      },
    )
    expect(result.code).toBe(0)
    expect(requests[1].variables).toEqual({
      agentId: 'a1',
      message: 'ок',
      conversationId: 'c9',
    })
    expect(requests[1].query).toContain('sendAgentMessage(agentId: $agentId')
    expect(result.out.join('\n')).toMatch(
      /ок[\s\S]*agentId: a1 \(Tech Lead\)[\s\S]*invocationId: i1[\s\S]*conversationId: c1[\s\S]*sessionId: s1/,
    )
  })

  it('send сообщает об ошибке резолва и не обращается к мутации', async () => {
    const { fetchImpl, requests } = makeFetch()
    const result = await run(['send', 'programmist', 'ок'], {
      fetchImpl,
      env: {},
    })
    expect(result.code).toBe(1)
    expect(result.err.join('\n')).toContain('не найден')
    expect(requests).toHaveLength(1)
  })

  it('send печатает ошибку GraphQL и выходит с кодом 1', async () => {
    const { fetchImpl } = makeFetch({
      errors: [{ message: 'Агент a1 не найден' }],
    })
    const result = await run(['send', 'a1', 'ок'], { fetchImpl, env: {} })
    expect(result.code).toBe(1)
    expect(result.err.join('\n')).toContain(
      'Ошибка GraphQL: Агент a1 не найден',
    )
  })
})
