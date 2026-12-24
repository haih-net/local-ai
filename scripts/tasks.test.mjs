import { afterEach, describe, expect, it } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import {
  COLUMNS,
  buildIndexMarkdown,
  checkKanban,
  createCard,
  parsePassportFields,
  readCards,
  runCli,
  serializePassport,
  setCard,
  slugify,
  splitCardContent,
  writeIndex,
} from './tasks.mjs'

/** Временные каталоги, которые нужно удалить после теста. */
const tempRoots = []

/**
 * Создаёт временный канбан с пустыми колонками.
 * @returns {{ root: string, tasksDir: string }}
 */
function makeBoard() {
  const root = mkdtempSync(path.join(tmpdir(), 'tasks-cli-'))
  tempRoots.push(root)
  const tasksDir = path.join(root, '.project', 'tasks')
  for (const column of COLUMNS) {
    mkdirSync(path.join(tasksDir, column), { recursive: true })
  }
  return { root, tasksDir }
}

afterEach(() => {
  while (tempRoots.length > 0) {
    rmSync(tempRoots.pop(), { recursive: true, force: true })
  }
})

/**
 * Записывает файл в папку карточки временного канбана.
 * @param {string} tasksDir
 * @param {string} column
 * @param {string} folder
 * @param {string} content
 * @param {string} [fileName]
 * @returns {string}
 */
function placeCard(tasksDir, column, folder, content, fileName = 'task.md') {
  const dir = path.join(tasksDir, column, folder)
  mkdirSync(dir, { recursive: true })
  const filePath = path.join(dir, fileName)
  writeFileSync(filePath, content, 'utf8')
  return filePath
}

/**
 * Записывает значение поля паспорта в YAML так же, как это делает стандарт.
 * @param {unknown} value
 * @returns {string}
 */
function rawValue(value) {
  if (value === null) {
    return 'null'
  }
  if (Array.isArray(value)) {
    return `[${value.join(', ')}]`
  }
  const text = String(value)
  return /[:#`"']/.test(text) ? JSON.stringify(text) : text
}

/**
 * Собирает текст карточки с паспортом по умолчанию; поля со значением undefined опускаются.
 * @param {Record<string, unknown>} [overrides]
 * @param {string} [body]
 * @returns {string}
 */
function cardText(overrides = {}, body = '') {
  const fields = {
    id: '010',
    title: 'Тестовая задача',
    owner: 'backend',
    status: 'in_progress',
    priority: 'P1',
    created: '2026-12-26',
    updated: '2026-12-27',
    awaiting: null,
    next: 'сделать шаг',
    epic: null,
    blocked_by: [],
    ...overrides,
  }
  const lines = ['---']
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue
    }
    lines.push(`${key}: ${rawValue(value)}`)
  }
  lines.push('---')
  return `${lines.join('\n')}\n\n${body || `# ${fields.title}\n\n## Цель\n\nПроверка.\n`}`
}

/**
 * Запускает CLI на временном канбане и возвращает код и вывод.
 * @param {string} root
 * @param {string[]} args
 * @param {string} [today]
 * @returns {{ code: number, stdout: string, stderr: string }}
 */
function runCliOn(root, args, today = '2026-12-27') {
  const stdout = []
  const stderr = []
  const code = runCli(args, {
    cwd: root,
    today,
    stdout: (line) => stdout.push(line),
    stderr: (line) => stderr.push(line),
  })
  return { code, stdout: stdout.join('\n'), stderr: stderr.join('\n') }
}

/**
 * Возвращает сообщения ошибок checkKanban в виде «путь: текст».
 * @param {string} tasksDir
 * @returns {string[]}
 */
function checkMessages(tasksDir) {
  return checkKanban(tasksDir).errors.map(
    (error) => `${error.path}: ${error.message}`,
  )
}

describe('разбор паспорта', () => {
  it('делит содержимое карточки на YAML-паспорт и markdown-тело', () => {
    const content = '---\nid: 010\n---\n\n# Заголовок\n'
    const parts = splitCardContent(content)
    expect(parts?.frontMatter).toBe('id: 010')
    expect(parts?.body).toBe('\n# Заголовок\n')
  })

  it('возвращает null, если файл не начинается с паспорта', () => {
    expect(splitCardContent('# Заголовок\n')).toBeNull()
  })

  it('разбирает все поля, null, кавычки и inline-массив blocked_by', () => {
    const raw = [
      'id: 010',
      'title: "Задача: с двоеточием и `кодом`"',
      "owner: 'tech-lead'",
      'status: in_progress',
      'priority: P1',
      'created: 2026-12-26',
      'updated: 2026-12-27',
      'awaiting: null',
      'next: "шаг с « #»"',
      'epic: 019',
      'blocked_by: [022, 023]',
    ].join('\n')
    const { fields, errors } = parsePassportFields(raw)
    expect(errors).toEqual([])
    expect(fields.title).toBe('Задача: с двоеточием и `кодом`')
    expect(fields.owner).toBe('tech-lead')
    expect(fields.status).toBe('in_progress')
    expect(fields.awaiting).toBeNull()
    expect(fields.next).toBe('шаг с « #»')
    expect(fields.epic).toBe('019')
    expect(fields.blocked_by).toEqual(['022', '023'])
  })

  it('разбирает экранированную кавычку внутри двойных кавычек', () => {
    const { fields } = parsePassportFields('title: "Кавычка \\"внутри\\""')
    expect(fields.title).toBe('Кавычка "внутри"')
  })

  it('разбирает пустой blocked_by в пустой массив', () => {
    const { fields } = parsePassportFields('blocked_by: []')
    expect(fields.blocked_by).toEqual([])
  })

  it('сообщает о непонятной строке паспорта', () => {
    const { errors } = parsePassportFields('id: 010\nэто не поле')
    expect(errors.join('\n')).toContain('непонятная строка паспорта')
  })
})

describe('запись паспорта', () => {
  it('заключает в двойные кавычки строки с «: », « #», кавычками и обратными кавычками', () => {
    const yaml = serializePassport({
      id: '010',
      title: 'Механики поиска: исследование и `код`',
      owner: 'codex',
      status: 'backlog',
      priority: 'P2',
      created: '2026-12-27',
      updated: '2026-12-27',
      awaiting: null,
      next: 'шаг #1',
      epic: null,
      blocked_by: ['022', '023'],
    })
    expect(yaml).toContain('title: "Механики поиска: исследование и `код`"')
    expect(yaml).toContain('next: "шаг #1"')
    expect(yaml).toContain('blocked_by: [022, 023]')
    expect(yaml).toContain('awaiting: null')
  })

  it('возвращает обратно те же значения после сериализации и разбора', () => {
    const passport = {
      id: '027',
      title: 'Механики поиска: исследование и `альтернатива`',
      owner: 'codex',
      status: 'backlog',
      priority: 'P3',
      created: '2026-12-26',
      updated: '2026-12-27',
      awaiting: null,
      next: 'исследовать "web_search" и «альтернативы»',
      epic: '019',
      blocked_by: ['022', '023'],
    }
    const { frontMatter } = splitCardContent(`${serializePassport(passport)}\n`)
    const parsed = parsePassportFields(frontMatter)
    expect(parsed.errors).toEqual([])
    expect(parsed.fields).toEqual(passport)
  })
})

describe('проверка канбана', () => {
  it('не находит ошибок на корректном канбане и считает задачи и эпики', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '019--big-epic',
      cardText({ id: '019', title: 'Большой эпик', owner: 'cto' }),
      'epic.md',
    )
    placeCard(
      tasksDir,
      '_progress',
      '019--big-epic',
      '# Вложение эпика\n',
      '01-part.md',
    )
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ epic: '019' }),
    )
    const result = checkKanban(tasksDir)
    expect(result.errors).toEqual([])
    expect(result.summary).toEqual({ total: 2, tasks: 1, epics: 1 })
  })

  it('сообщает об отсутствии паспорта', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      '# Заголовок без паспорта\n',
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('нет паспорта'),
    )
  })

  it('требует обязательные поля паспорта', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ next: undefined }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('нет обязательного поля «next»'),
    )
  })

  it('сообщает об owner вне словаря ролей', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ owner: 'qa' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('owner «qa» вне словаря ролей'),
    )
  })

  it('сообщает о status вне словаря статусов', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'wip' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('status «wip» вне словаря статусов'),
    )
  })

  it('сообщает о priority вне словаря приоритетов', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ priority: 'P9' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('priority «P9» вне словаря приоритетов'),
    )
  })

  it('требует даты created и updated в формате YYYY-MM-DD', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ created: '27.12.2026' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('created должен быть датой YYYY-MM-DD'),
    )
    const { tasksDir: secondDir } = makeBoard()
    placeCard(
      secondDir,
      '_progress',
      '010--test-task',
      cardText({ updated: '2026-02-30' }),
    )
    expect(checkMessages(secondDir)).toContainEqual(
      expect.stringContaining('updated должен быть датой YYYY-MM-DD'),
    )
  })

  it('требует id из трёх цифр', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '10--test-task', cardText({ id: '10' }))
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('id должен состоять из трёх цифр'),
    )
  })

  it('требует совпадения id с префиксом папки', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText({ id: '011' }))
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('не совпадает с префиксом папки'),
    )
  })

  it('требует имя папки вида <id>--<slug> в kebab-case', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--Не_слаг', cardText())
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('имя папки «010--Не_слаг»'),
    )
  })

  it('требует совпадения title с заголовком карточки', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ title: 'Одно название' }, '# Другое название\n'),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('не совпадает с заголовком'),
    )
  })

  it('требует, чтобы колонка соответствовала статусу', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'backlog' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('должен лежать в колонке _backlog'),
    )
  })

  it('находит дубль id между колонками', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    placeCard(
      tasksDir,
      '_backlog',
      '010--test-task',
      cardText({ status: 'backlog' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('дубль id 010'),
    )
  })

  it('находит несколько карточек в одной папке', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText(), 'task.md')
    placeCard(tasksDir, '_progress', '010--test-task', cardText(), 'epic.md')
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('допустима одна карточка'),
    )
  })

  it('запрещает awaiting при статусе, отличном от awaiting', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ awaiting: 'cto' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('awaiting допустим только при status: awaiting'),
    )
  })

  it('сообщает об awaiting не из словаря ролей', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'awaiting', awaiting: 'qa' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('awaiting «qa» вне словаря ролей'),
    )
  })

  it('требует awaiting при статусе awaiting', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'awaiting', awaiting: null }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('при status: awaiting нужно указать awaiting'),
    )
  })

  it('проверяет, что epic ссылается на существующий id', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ epic: '999' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('epic 999 ссылается на несуществующий id'),
    )
  })

  it('проверяет, что blocked_by ссылается на существующий id', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ blocked_by: ['999'] }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('blocked_by ссылается на несуществующий id 999'),
    )
  })

  it('запрещает blocked_by ссылаться на саму карточку', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ blocked_by: ['010'] }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('blocked_by не может ссылаться на саму карточку'),
    )
  })

  it('находит цикл в blocked_by', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ blocked_by: ['011'] }),
    )
    placeCard(
      tasksDir,
      '_progress',
      '011--second-task',
      cardText({ id: '011', title: 'Вторая задача', blocked_by: ['010'] }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('blocked_by образует цикл'),
    )
  })

  it('требует раздел ## Отчёт при переводе в review и done', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'review' }),
    )
    expect(checkMessages(tasksDir)).toContainEqual(
      expect.stringContaining('раздел «## Отчёт» обязателен'),
    )
    const { tasksDir: secondDir } = makeBoard()
    placeCard(
      secondDir,
      '_review',
      '010--test-task',
      cardText(
        { status: 'review' },
        '# Тестовая задача\n\n## Отчёт\n\n- **Сделано:** тест\n',
      ),
    )
    expect(checkMessages(secondDir)).toEqual([])
  })
})

describe('команда set', () => {
  it('меняет поле паспорта и обновляет updated', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const result = setCard(
      tasksDir,
      '010',
      { priority: 'P0', next: 'новый шаг' },
      { today: '2026-12-28' },
    )
    expect(result).toMatchObject({ ok: true, moved: false })
    const content = readFileSync(filePath, 'utf8')
    expect(content).toContain('priority: P0')
    expect(content).toContain('next: новый шаг')
    expect(content).toContain('updated: 2026-12-28')
    expect(content).toContain('created: 2026-12-26')
    expect(content).toContain('## Цель')
  })

  it('переносит папку в колонку нового статуса', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(
        { status: 'in_progress' },
        '# Тестовая задача\n\n## Отчёт\n\n- **Сделано:** тест\n',
      ),
    )
    const result = setCard(
      tasksDir,
      '010',
      { status: 'review' },
      { today: '2026-12-28' },
    )
    expect(result).toMatchObject({
      ok: true,
      moved: true,
      path: '_review/010--test-task/task.md',
    })
    expect(
      existsSync(path.join(tasksDir, '_review', '010--test-task', 'task.md')),
    ).toBe(true)
    expect(existsSync(path.join(tasksDir, '_progress', '010--test-task'))).toBe(
      false,
    )
    const content = readFileSync(
      path.join(tasksDir, '_review', '010--test-task', 'task.md'),
      'utf8',
    )
    expect(content).toContain('status: review')
    expect(content).toContain('updated: 2026-12-28')
  })

  it('сбрасывает awaiting при смене статуса с awaiting', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ status: 'awaiting', awaiting: 'tech-lead' }),
    )
    const result = setCard(tasksDir, '010', { status: 'in_progress' })
    expect(result).toMatchObject({ ok: true, moved: false })
    const content = readFileSync(
      path.join(tasksDir, '_progress', '010--test-task', 'task.md'),
      'utf8',
    )
    expect(content).toContain('status: in_progress')
    expect(content).toContain('awaiting: null')
  })

  it('сохраняет awaiting, заданный явно при переводе в awaiting', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const result = setCard(tasksDir, '010', {
      status: 'awaiting',
      awaiting: 'cto',
    })
    expect(result).toMatchObject({ ok: true })
    const content = readFileSync(
      path.join(tasksDir, '_progress', '010--test-task', 'task.md'),
      'utf8',
    )
    expect(content).toContain('status: awaiting')
    expect(content).toContain('awaiting: cto')
  })

  it('отклоняет status=awaiting без непустого awaiting и ничего не меняет', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const before = readFileSync(filePath, 'utf8')
    const result = setCard(
      tasksDir,
      '010',
      { status: 'awaiting' },
      { today: '2026-12-28' },
    )
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('awaiting')
    expect(readFileSync(filePath, 'utf8')).toBe(before)
  })

  it('отклоняет изменение id', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const before = readFileSync(filePath, 'utf8')
    const result = setCard(tasksDir, '010', { id: '011' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain('id менять нельзя')
    expect(readFileSync(filePath, 'utf8')).toBe(before)
  })

  it('отклоняет неизвестный ключ', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const result = setCard(tasksDir, '010', { title: 'Другое' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain('поле «title» менять нельзя')
  })

  it('отклоняет перенос при конфликте папки в целевой колонке и не трогает карточку', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(
        { status: 'in_progress' },
        '# Тестовая задача\n\n## Отчёт\n\n- **Сделано:** тест\n',
      ),
    )
    const before = readFileSync(filePath, 'utf8')
    mkdirSync(path.join(tasksDir, '_review', '010--test-task'), {
      recursive: true,
    })
    const result = setCard(tasksDir, '010', { status: 'review' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain('уже есть папка 010--test-task')
    expect(readFileSync(filePath, 'utf8')).toBe(before)
    expect(
      existsSync(path.join(tasksDir, '_progress', '010--test-task', 'task.md')),
    ).toBe(true)
  })

  it('пишет blocked_by в inline-массиве и очищает пустым значением', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_backlog',
      '022--first',
      cardText({ id: '022', title: 'Первая', status: 'backlog' }),
    )
    placeCard(
      tasksDir,
      '_backlog',
      '023--second',
      cardText({ id: '023', title: 'Вторая', status: 'backlog' }),
    )
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    expect(setCard(tasksDir, '010', { blocked_by: '022,023' }).ok).toBe(true)
    expect(readFileSync(filePath, 'utf8')).toContain('blocked_by: [022, 023]')
    expect(setCard(tasksDir, '010', { blocked_by: '' }).ok).toBe(true)
    expect(readFileSync(filePath, 'utf8')).toContain('blocked_by: []')
  })

  it('отклоняет перевод в review без раздела ## Отчёт и ничего не меняет', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const before = readFileSync(filePath, 'utf8')
    const result = setCard(tasksDir, '010', { status: 'review' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain('## Отчёт')
    expect(readFileSync(filePath, 'utf8')).toBe(before)
    expect(existsSync(path.join(tasksDir, '_progress', '010--test-task'))).toBe(
      true,
    )
  })

  it('отклоняет значение статуса вне словаря и ничего не меняет', () => {
    const { tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const before = readFileSync(filePath, 'utf8')
    const result = setCard(tasksDir, '010', { status: 'wip' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain(
      'status «wip» вне словаря статусов',
    )
    expect(readFileSync(filePath, 'utf8')).toBe(before)
  })

  it('сообщает о ненайденной карточке', () => {
    const { tasksDir } = makeBoard()
    const result = setCard(tasksDir, '999', { priority: 'P0' })
    expect(result).toMatchObject({ ok: false })
    expect(result.errors.join('\n')).toContain('не найдена')
  })
})

describe('команда new', () => {
  it('создаёт карточку со следующим id по всем колонкам и шаблоном 021', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    placeCard(
      tasksDir,
      '_backlog',
      '025--company-tasks',
      cardText({ id: '025', title: 'Задачи компании', status: 'backlog' }),
    )
    placeCard(
      tasksDir,
      '_progress',
      '019--big-epic',
      cardText({ id: '019', title: 'Большой эпик', owner: 'cto' }),
      'epic.md',
    )
    const result = createCard(tasksDir, {
      title: 'Проверка CLI: новый скил',
      owner: 'backend',
      priority: 'P1',
      epic: '019',
      today: '2026-12-27',
    })
    expect(result).toMatchObject({
      ok: true,
      id: '026',
      path: '_backlog/026--proverka-cli-novyy-skil/task.md',
    })
    const content = readFileSync(path.join(tasksDir, result.path), 'utf8')
    expect(content).toContain('id: 026')
    expect(content).toContain('title: "Проверка CLI: новый скил"')
    expect(content).toContain('owner: backend')
    expect(content).toContain('status: backlog')
    expect(content).toContain('priority: P1')
    expect(content).toContain('created: 2026-12-27')
    expect(content).toContain('updated: 2026-12-27')
    expect(content).toContain('awaiting: null')
    expect(content).toContain('epic: 019')
    expect(content).toContain('blocked_by: []')
    expect(content).toContain('# Проверка CLI: новый скил')
    expect(content).toContain('## Вход')
    expect(content).toContain('## Цель')
    expect(content).toContain('## Критерии приёмки')
    expect(checkKanban(tasksDir).errors).toEqual([])
  })

  it('требует owner и проверяет его по словарю', () => {
    const { tasksDir } = makeBoard()
    expect(
      createCard(tasksDir, { title: 'Без владельца' }).errors.join('\n'),
    ).toContain('--owner обязателен')
    expect(
      createCard(tasksDir, {
        title: 'Плохой владелец',
        owner: 'qa',
      }).errors.join('\n'),
    ).toContain('owner «qa» вне словаря ролей')
  })

  it('проверяет приоритет и ссылку на эпик', () => {
    const { tasksDir } = makeBoard()
    expect(
      createCard(tasksDir, {
        title: 'Задача',
        owner: 'cto',
        priority: 'P9',
      }).errors.join('\n'),
    ).toContain('priority «P9» вне словаря приоритетов')
    expect(
      createCard(tasksDir, {
        title: 'Задача',
        owner: 'cto',
        epic: '999',
      }).errors.join('\n'),
    ).toContain('epic 999 ссылается на несуществующий id')
  })

  it('ставит приоритет P2 по умолчанию и epic null', () => {
    const { tasksDir } = makeBoard()
    const result = createCard(tasksDir, {
      title: 'Обычная задача',
      owner: 'cto',
    })
    expect(result.ok).toBe(true)
    const content = readFileSync(path.join(tasksDir, result.path), 'utf8')
    expect(content).toContain('priority: P2')
    expect(content).toContain('epic: null')
  })

  it('строит slug транслитерацией в kebab-case', () => {
    expect(slugify('Скил tasks в .codex/skills')).toBe(
      'skil-tasks-v-codex-skills',
    )
    expect(slugify('Ёлка и Щука')).toBe('elka-i-schuka')
    expect(slugify('CLI канбана — scripts/tasks.mjs, тесты, INDEX.md')).toBe(
      'cli-kanbana-scripts-tasks-mjs-testy-index-md',
    )
  })
})

describe('команда index', () => {
  it('строит таблицу всех карточек, экранирует | и заполняет блок «Ждём решений»', () => {
    const { tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ next: 'шаг | дальше' }),
    )
    placeCard(
      tasksDir,
      '_progress',
      '024--skills',
      cardText({
        id: '024',
        title: 'Сравнение A | B',
        owner: 'codex',
        status: 'awaiting',
        awaiting: 'tech-lead',
        updated: '2026-12-27',
        next: 'проверить видимость',
      }),
    )
    const content = buildIndexMarkdown(readCards(tasksDir))
    expect(content).toContain(
      'Генерируется командой `pnpm tasks index`, руками не править.',
    )
    expect(content).toContain(
      '| 010 | Тестовая задача | in_progress | backend | P1 | — | шаг \\| дальше |',
    )
    expect(content).toContain(
      '| 024 | Сравнение A \\| B | awaiting | codex | P1 | tech-lead | проверить видимость |',
    )
    expect(content).toContain('## Ждём решений')
    expect(content).toContain(
      '| 024 | Сравнение A \\| B | tech-lead | проверить видимость | 2026-12-27 |',
    )
    expect(content.indexOf('| 010 |')).toBeLessThan(content.indexOf('| 024 |'))
  })

  it('пишет, что карточек, ожидающих решений, нет', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const content = buildIndexMarkdown(readCards(tasksDir))
    expect(content).toContain('Карточек, ожидающих решений, нет.')
  })

  it('не содержит дату и время генерации в шапке', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const content = buildIndexMarkdown(readCards(tasksDir))
    const header = content.split('\n').slice(0, 5).join('\n')
    expect(header).not.toMatch(/\d{4}-\d{2}-\d{2}/)
  })

  it('идемпотентен: повторный запуск не меняет файл', () => {
    const { tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const first = writeIndex(tasksDir)
    expect(first.changed).toBe(true)
    const before = readFileSync(first.filePath, 'utf8')
    const second = writeIndex(tasksDir)
    expect(second.changed).toBe(false)
    expect(readFileSync(first.filePath, 'utf8')).toBe(before)
  })

  it('через CLI сообщает, обновлён ли INDEX.md', () => {
    const { root, tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const first = runCliOn(root, ['index'])
    expect(first).toMatchObject({ code: 0 })
    expect(first.stdout).toContain('INDEX.md обновлён')
    const second = runCliOn(root, ['index'])
    expect(second.stdout).toContain('INDEX.md актуален')
    expect(existsSync(path.join(tasksDir, 'INDEX.md'))).toBe(true)
  })
})

describe('команды list, mine и show', () => {
  /**
   * Заводит канбан с карточками разных владельцев, статусов и эпиков.
   * @returns {{ root: string, tasksDir: string }}
   */
  function makeSampleBoard() {
    const board = makeBoard()
    const { tasksDir } = board
    placeCard(
      tasksDir,
      '_progress',
      '019--big-epic',
      cardText({ id: '019', title: 'Большой эпик', owner: 'cto' }),
      'epic.md',
    )
    placeCard(
      tasksDir,
      '_progress',
      '003--first-task',
      cardText({
        id: '003',
        title: 'Первая задача',
        owner: 'cto',
        epic: '019',
      }),
    )
    placeCard(
      tasksDir,
      '_progress',
      '024--skills',
      cardText({
        id: '024',
        title: 'Видимость скилов',
        owner: 'codex',
        status: 'awaiting',
        awaiting: 'tech-lead',
        priority: 'P0',
        epic: '019',
      }),
    )
    placeCard(
      tasksDir,
      '_backlog',
      '027--web-search',
      cardText({
        id: '027',
        title: 'Механики поиска',
        owner: 'codex',
        status: 'backlog',
        priority: 'P3',
      }),
    )
    return board
  }

  it('list выводит таблицу всех карточек по возрастанию id', () => {
    const { root } = makeSampleBoard()
    const { code, stdout } = runCliOn(root, ['list'])
    expect(code).toBe(0)
    const lines = stdout.split('\n')
    expect(lines[0]).toContain('ID')
    expect(lines.slice(1).map((line) => line.slice(0, 3))).toEqual([
      '003',
      '019',
      '024',
      '027',
    ])
  })

  it('list --json отдаёт массив с полями паспорта, path и kind', () => {
    const { root } = makeSampleBoard()
    const { code, stdout } = runCliOn(root, ['list', '--json'])
    expect(code).toBe(0)
    const cards = JSON.parse(stdout)
    expect(cards.map((card) => card.id)).toEqual(['003', '019', '024', '027'])
    expect(cards[1]).toMatchObject({
      id: '019',
      title: 'Большой эпик',
      owner: 'cto',
      status: 'in_progress',
      priority: 'P1',
      created: '2026-12-26',
      updated: '2026-12-27',
      awaiting: null,
      next: 'сделать шаг',
      epic: null,
      blocked_by: [],
      path: '_progress/019--big-epic/epic.md',
      kind: 'epic',
    })
    expect(cards[2].kind).toBe('task')
    expect(cards[2].awaiting).toBe('tech-lead')
  })

  it('list --json на пустом канбане печатает []', () => {
    const { root } = makeBoard()
    const { code, stdout } = runCliOn(root, ['list', '--json'])
    expect(code).toBe(0)
    expect(stdout).toBe('[]')
  })

  it('list фильтрует по owner, status, awaiting, priority и epic', () => {
    const { root } = makeSampleBoard()
    expect(
      JSON.parse(
        runCliOn(root, ['list', '--owner', 'cto', '--json']).stdout,
      ).map((card) => card.id),
    ).toEqual(['003', '019'])
    expect(
      JSON.parse(
        runCliOn(root, ['list', '--status', 'awaiting', '--json']).stdout,
      ).map((card) => card.id),
    ).toEqual(['024'])
    expect(
      JSON.parse(
        runCliOn(root, ['list', '--awaiting', 'tech-lead', '--json']).stdout,
      ).map((card) => card.id),
    ).toEqual(['024'])
    expect(
      JSON.parse(
        runCliOn(root, ['list', '--priority', 'P3', '--json']).stdout,
      ).map((card) => card.id),
    ).toEqual(['027'])
    expect(
      JSON.parse(
        runCliOn(root, ['list', '--epic', '019', '--json']).stdout,
      ).map((card) => card.id),
    ).toEqual(['003', '024'])
  })

  it('list с неизвестным значением фильтра возвращает код 1 и не печатает JSON', () => {
    const { root } = makeSampleBoard()
    const { code, stdout, stderr } = runCliOn(root, [
      'list',
      '--owner',
      'qa',
      '--json',
    ])
    expect(code).toBe(1)
    expect(stdout).toBe('')
    expect(stderr).toContain('неизвестное значение --owner')
  })

  it('mine <role> совпадает с list --owner <role>', () => {
    const { root } = makeSampleBoard()
    const mine = runCliOn(root, ['mine', 'codex', '--json'])
    const list = runCliOn(root, ['list', '--owner', 'codex', '--json'])
    expect(mine.code).toBe(0)
    expect(mine.stdout).toBe(list.stdout)
    const ids = JSON.parse(mine.stdout).map((card) => card.id)
    expect(ids).toEqual(['024', '027'])
  })

  it('mine без роли возвращает код 1', () => {
    const { root } = makeSampleBoard()
    expect(runCliOn(root, ['mine']).code).toBe(1)
    expect(runCliOn(root, ['mine', 'qa']).code).toBe(1)
  })

  it('show <id> печатает паспорт, путь и текст карточки', () => {
    const { root } = makeSampleBoard()
    const { code, stdout } = runCliOn(root, ['show', '024'])
    expect(code).toBe(0)
    expect(stdout).toContain('id: 024')
    expect(stdout).toContain('awaiting: tech-lead')
    expect(stdout).toContain('kind: task')
    expect(stdout).toContain('path: _progress/024--skills/task.md')
    expect(stdout).toContain('# Видимость скилов')
  })

  it('show <id> --json печатает объект карточки', () => {
    const { root } = makeSampleBoard()
    const { code, stdout } = runCliOn(root, ['show', '019', '--json'])
    expect(code).toBe(0)
    expect(JSON.parse(stdout)).toMatchObject({
      id: '019',
      kind: 'epic',
      path: '_progress/019--big-epic/epic.md',
    })
  })

  it('show с неизвестным id возвращает код 1', () => {
    const { root } = makeSampleBoard()
    const { code, stderr } = runCliOn(root, ['show', '999'])
    expect(code).toBe(1)
    expect(stderr).toContain('не найдена')
  })

  it('печатает справку без команды и возвращает код 0', () => {
    const { root } = makeBoard()
    const { code, stdout } = runCliOn(root, [])
    expect(code).toBe(0)
    expect(stdout).toContain('Команды:')
    expect(runCliOn(root, ['--help']).code).toBe(0)
  })

  it('возвращает код 1 для неизвестной команды', () => {
    const { root } = makeBoard()
    expect(runCliOn(root, ['remove', '010']).code).toBe(1)
  })
})

describe('команда check через CLI', () => {
  it('возвращает 0 и сводку на корректном канбане', () => {
    const { root, tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const { code, stdout } = runCliOn(root, ['check'])
    expect(code).toBe(0)
    expect(stdout).toContain('Проверено карточек: 1')
    expect(stdout).toContain('эпиков: 0')
  })

  it('возвращает 1 и печатает ошибки с путём к карточке', () => {
    const { root, tasksDir } = makeBoard()
    placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText({ owner: 'qa' }),
    )
    const { code, stderr } = runCliOn(root, ['check'])
    expect(code).toBe(1)
    expect(stderr).toContain(
      '_progress/010--test-task/task.md: owner «qa» вне словаря ролей',
    )
  })
})

describe('команда set через CLI', () => {
  it('меняет поле и печатает путь к карточке', () => {
    const { root, tasksDir } = makeBoard()
    placeCard(tasksDir, '_progress', '010--test-task', cardText())
    const { code, stdout } = runCliOn(
      root,
      ['set', '010', 'priority=P0'],
      '2026-12-28',
    )
    expect(code).toBe(0)
    expect(stdout).toContain('Карточка 010 обновлена')
    const content = readFileSync(
      path.join(tasksDir, '_progress', '010--test-task', 'task.md'),
      'utf8',
    )
    expect(content).toContain('priority: P0')
    expect(content).toContain('updated: 2026-12-28')
  })

  it('возвращает 1 и ничего не меняет при ошибке', () => {
    const { root, tasksDir } = makeBoard()
    const filePath = placeCard(
      tasksDir,
      '_progress',
      '010--test-task',
      cardText(),
    )
    const before = readFileSync(filePath, 'utf8')
    const { code, stderr } = runCliOn(root, ['set', '010', 'status=review'])
    expect(code).toBe(1)
    expect(stderr).toContain('## Отчёт')
    expect(readFileSync(filePath, 'utf8')).toBe(before)
  })
})
