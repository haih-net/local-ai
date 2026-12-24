// @ts-check
/**
 * CLI канбана задач компании: list, show, mine, set, new, index, check.
 * Стандарт карточки и паспорта — `.project/tasks/README.md`.
 * Запуск: `pnpm tasks <команда>`.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * @typedef {Object} Passport
 * @property {string} id
 * @property {string} title
 * @property {string} owner
 * @property {string} status
 * @property {string} priority
 * @property {string} created
 * @property {string} updated
 * @property {string | null} awaiting
 * @property {string} next
 * @property {string | null} epic
 * @property {string[]} blocked_by
 */

/**
 * @typedef {Object} KanbanCard
 * @property {string} tasksDir
 * @property {string} column
 * @property {string} folderName
 * @property {string | null} folderId
 * @property {string} dir
 * @property {string} fileName
 * @property {string} filePath
 * @property {string} relativePath
 * @property {'task' | 'epic'} kind
 * @property {string} content
 * @property {string} body
 * @property {Record<string, unknown> | null} passport
 * @property {string[]} passportErrors
 */

/** Колонки канбана в порядке движения карточки. */
export const COLUMNS = ['_backlog', '_progress', '_review', '_done']

/** Роли-владельцы из паспорта карточки. */
export const OWNER_ROLES = [
  'ceo',
  'cto',
  'tech-lead',
  'backend',
  'frontend',
  'codex',
  'hr',
  'writer',
  'ba',
  'pm',
  'product',
  'main',
]

/** Статусы карточки. */
export const STATUSES = ['backlog', 'in_progress', 'awaiting', 'review', 'done']

/** Приоритеты карточки. */
export const PRIORITIES = ['P0', 'P1', 'P2', 'P3']

/** Колонка, в которой должна лежать карточка с данным статусом. */
export const STATUS_COLUMN = {
  backlog: '_backlog',
  in_progress: '_progress',
  awaiting: '_progress',
  review: '_review',
  done: '_done',
}

/** Порядок полей паспорта при записи. */
export const PASSPORT_FIELDS = [
  'id',
  'title',
  'owner',
  'status',
  'priority',
  'created',
  'updated',
  'awaiting',
  'next',
  'epic',
  'blocked_by',
]

/** Поля паспорта, которые разрешено менять командой set. */
export const EDITABLE_FIELDS = [
  'owner',
  'status',
  'priority',
  'awaiting',
  'next',
  'epic',
  'blocked_by',
]

/** Формат имени папки карточки: три цифры id, «--» и kebab-case slug. */
export const FOLDER_NAME_PATTERN = /^(\d{3})--([a-z0-9]+(?:-[a-z0-9]+)*)$/

/** Формат id карточки. */
export const ID_PATTERN = /^\d{3}$/

/** Справка по командам CLI. */
const HELP_TEXT = `pnpm tasks — канбан задач компании

Команды:
  list [фильтры] [--json]                       список карточек
  show <id> [--json]                            паспорт, путь и текст карточки
  mine <role> [фильтры] [--json]                карточки роли (list --owner <role>)
  set <id> key=value…                           изменить поле паспорта
  new <название> --owner <role> [--priority P2] [--epic <id>]
  index                                         пересобрать .project/tasks/INDEX.md
  check                                         проверить паспорта и колонки

Фильтры list/mine: --owner, --status, --awaiting, --priority, --epic
Роли: ${OWNER_ROLES.join(', ')}
Статусы: ${STATUSES.join(', ')}
Приоритеты: ${PRIORITIES.join(', ')}`

/**
 * Возвращает дату в формате YYYY-MM-DD по локальному времени.
 * @param {Date} [date]
 * @returns {string}
 */
export function formatDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Проверяет, что значение — существующая дата в формате YYYY-MM-DD.
 * @param {unknown} value
 * @returns {boolean}
 */
function isDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/**
 * Проверяет, что значение — id карточки из трёх цифр.
 * @param {unknown} value
 * @returns {boolean}
 */
function isCardId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value)
}

/**
 * Делит содержимое карточки на YAML-паспорт и markdown-тело.
 * @param {string} content
 * @returns {{ frontMatter: string, body: string } | null}
 */
export function splitCardContent(content) {
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (lines[0] !== '---') {
    return null
  }
  const endIndex = lines.indexOf('---', 1)
  if (endIndex === -1) {
    return null
  }
  return {
    frontMatter: lines.slice(1, endIndex).join('\n'),
    body: lines.slice(endIndex + 1).join('\n'),
  }
}

/** Соответствие escape-последовательностей в двойных кавычках. */
const ESCAPE_MAP = { '"': '"', '\\': '\\', n: '\n', t: '\t', r: '\r' }

/**
 * Снимает внешние кавычки со значения YAML, если они есть.
 * @param {string} text
 * @returns {string}
 */
function unquoteValue(text) {
  const quoted =
    text.length >= 2 &&
    ((text.startsWith('"') && text.endsWith('"')) ||
      (text.startsWith("'") && text.endsWith("'")))
  return quoted ? text.slice(1, -1) : text
}

/**
 * Разбирает одно значение скаляра YAML: строку, null, кавычки или inline-массив.
 * @param {string} text
 * @param {string} key
 * @param {string[]} errors
 * @returns {string | null | string[]}
 */
function parseScalarValue(text, key, errors) {
  if (text === '') {
    return ''
  }
  if (text === 'null' || text === '~') {
    return null
  }
  if (text.startsWith('"')) {
    if (!text.endsWith('"') || text.length < 2) {
      errors.push(`незакрытая кавычка в поле «${key}»`)
      return text
    }
    return text
      .slice(1, -1)
      .replace(/\\(.)/g, (_, char) => ESCAPE_MAP[char] ?? char)
  }
  if (text.startsWith("'")) {
    if (!text.endsWith("'") || text.length < 2) {
      errors.push(`незакрытая кавычка в поле «${key}»`)
      return text
    }
    return text.slice(1, -1).replace(/''/g, "'")
  }
  if (text.startsWith('[')) {
    if (!text.endsWith(']')) {
      errors.push(`незакрытый массив в поле «${key}»`)
      return text
    }
    const inner = text.slice(1, -1).trim()
    if (inner === '') {
      return []
    }
    return inner.split(',').map((item) => unquoteValue(item.trim()))
  }
  return text
}

/**
 * Разбирает YAML-паспорт карточки в набор полей.
 * Поддерживает строки, null, значения в кавычках и inline-массив blocked_by.
 * @param {string} frontMatter
 * @returns {{ fields: Record<string, unknown>, errors: string[] }}
 */
export function parsePassportFields(frontMatter) {
  /** @type {Record<string, unknown>} */
  const fields = {}
  const errors = []
  for (const line of frontMatter.split(/\r?\n/)) {
    if (line.trim() === '' || line.trim().startsWith('#')) {
      continue
    }
    const match = /^([A-Za-z_][A-Za-z0-9_]*):(?:\s*(.*))?$/.exec(line)
    if (!match) {
      errors.push(`непонятная строка паспорта: «${line}»`)
      continue
    }
    const key = match[1]
    if (key in fields) {
      errors.push(`поле «${key}» указано дважды`)
      continue
    }
    fields[key] = parseScalarValue((match[2] ?? '').trim(), key, errors)
  }
  return { fields, errors }
}

/**
 * Читает один файл карточки и разбирает его паспорт.
 * @param {{ tasksDir: string, column: string, folderName: string, dir: string, fileName: string, kind: 'task' | 'epic' }} source
 * @returns {KanbanCard}
 */
function readCardFile(source) {
  const { tasksDir, column, folderName, dir, fileName, kind } = source
  const filePath = path.join(dir, fileName)
  const content = readFileSync(filePath, 'utf8')
  const folderMatch = FOLDER_NAME_PATTERN.exec(folderName)
  const split = splitCardContent(content)
  /** @type {Record<string, unknown> | null} */
  let passport = null
  /** @type {string[]} */
  const passportErrors = []
  let body = content
  if (split) {
    body = split.body
    const parsed = parsePassportFields(split.frontMatter)
    passport = parsed.fields
    passportErrors.push(...parsed.errors)
  }
  return {
    tasksDir,
    column,
    folderName,
    folderId: folderMatch ? folderMatch[1] : null,
    dir,
    fileName,
    filePath,
    relativePath: `${column}/${folderName}/${fileName}`,
    kind,
    content,
    body,
    passport,
    passportErrors,
  }
}

/**
 * Читает все карточки канбана из колонок `.project/tasks`.
 * Смотрит только `task.md` и `epic.md`; вложения эпиков карточками не считаются.
 * @param {string} tasksDir
 * @returns {KanbanCard[]}
 */
export function readCards(tasksDir) {
  /** @type {KanbanCard[]} */
  const cards = []
  for (const column of COLUMNS) {
    const columnDir = path.join(tasksDir, column)
    if (!existsSync(columnDir)) {
      continue
    }
    const folders = readdirSync(columnDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
    for (const folderName of folders) {
      const dir = path.join(columnDir, folderName)
      const cardFiles = ['task.md', 'epic.md'].filter((fileName) =>
        existsSync(path.join(dir, fileName)),
      )
      for (const fileName of cardFiles) {
        const card = readCardFile({
          tasksDir,
          column,
          folderName,
          dir,
          fileName,
          kind: fileName === 'epic.md' ? 'epic' : 'task',
        })
        if (cardFiles.length > 1) {
          card.passportErrors.push(
            `в папке ${folderName} одновременно ${cardFiles.join(' и ')} — допустима одна карточка`,
          )
        }
        cards.push(card)
      }
    }
  }
  return cards
}

/**
 * Сравнивает карточки по возрастанию id для детерминированного вывода.
 * @param {KanbanCard} left
 * @param {KanbanCard} right
 * @returns {number}
 */
export function compareCards(left, right) {
  const leftId = typeof left.passport?.id === 'string' ? left.passport.id : ''
  const rightId =
    typeof right.passport?.id === 'string' ? right.passport.id : ''
  if (leftId !== rightId) {
    return leftId < rightId ? -1 : 1
  }
  return left.relativePath < right.relativePath
    ? -1
    : left.relativePath > right.relativePath
      ? 1
      : 0
}

/**
 * Строит индекс id → карточки для проверки ссылок и дублей.
 * @param {KanbanCard[]} cards
 * @returns {Map<string, KanbanCard[]>}
 */
export function buildIdIndex(cards) {
  /** @type {Map<string, KanbanCard[]>} */
  const index = new Map()
  for (const card of cards) {
    const id = card.passport?.id
    if (typeof id !== 'string') {
      continue
    }
    const list = index.get(id) ?? []
    list.push(card)
    index.set(id, list)
  }
  return index
}

/**
 * Собирает граф зависимостей blocked_by по всем карточкам канбана.
 * @param {KanbanCard[]} cards
 * @param {{ id: string, blockedBy: string[] }} [override] изменённая карточка для set
 * @returns {Map<string, string[]>}
 */
export function buildBlockedByGraph(cards, override) {
  /** @type {Map<string, string[]>} */
  const graph = new Map()
  for (const card of cards) {
    const id = card.passport?.id
    const blockedBy = card.passport?.blocked_by
    if (typeof id !== 'string' || !Array.isArray(blockedBy)) {
      continue
    }
    graph.set(
      id,
      blockedBy.filter((item) => typeof item === 'string'),
    )
  }
  if (override) {
    graph.set(override.id, override.blockedBy)
  }
  return graph
}

/**
 * Ищет цикл в зависимостях blocked_by, достижимый из карточки.
 * @param {string} startId
 * @param {Map<string, string[]>} graph
 * @returns {string[] | null} участники цикла по кругу или null
 */
export function findBlockedByCycle(startId, graph) {
  /** @type {Map<string, number>} 1 — в обходе, 2 — проверена */
  const state = new Map()
  /** @type {string[]} */
  const stack = []

  /**
   * Обходит зависимости в глубину и возвращает цикл, если он встретился.
   * @param {string} id
   * @returns {string[] | null}
   */
  function visit(id) {
    const mark = state.get(id)
    if (mark === 1) {
      return stack.slice(stack.indexOf(id)).concat(id)
    }
    if (mark === 2) {
      return null
    }
    state.set(id, 1)
    stack.push(id)
    for (const dependency of graph.get(id) ?? []) {
      const cycle = visit(dependency)
      if (cycle) {
        return cycle
      }
    }
    stack.pop()
    state.set(id, 2)
    return null
  }

  return visit(startId)
}

/**
 * Находит первый заголовок первого уровня в теле карточки.
 * @param {string} body
 * @returns {string | null}
 */
export function findTitleHeading(body) {
  for (const line of body.split(/\r?\n/)) {
    const match = /^#\s+(.+?)\s*$/.exec(line)
    if (match) {
      return match[1]
    }
  }
  return null
}

/**
 * Проверяет, есть ли в теле карточки раздел «## Отчёт».
 * @param {string} body
 * @returns {boolean}
 */
export function hasReportSection(body) {
  return /^##\s+Отчёт\s*$/m.test(body)
}

/**
 * Проверяет ссылки паспорта: epic, blocked_by и циклы зависимостей.
 * @param {KanbanCard} card
 * @param {{ idIndex: Map<string, KanbanCard[]>, blockedById: Map<string, string[]> }} context
 * @returns {string[]}
 */
function validateLinks(card, context) {
  const errors = []
  const passport = card.passport
  if (!passport) {
    return errors
  }
  const id = passport.id
  if ('epic' in passport && passport.epic !== null) {
    if (!isCardId(passport.epic)) {
      errors.push(
        `epic должен быть id из трёх цифр или null: «${displayValue(passport.epic)}»`,
      )
    } else if (passport.epic === id) {
      errors.push('epic не может ссылаться на саму карточку')
    } else if (!context.idIndex.has(passport.epic)) {
      errors.push(`epic ${passport.epic} ссылается на несуществующий id`)
    }
  }
  if ('blocked_by' in passport) {
    if (!Array.isArray(passport.blocked_by)) {
      errors.push('blocked_by должен быть массивом id: [022, 023]')
    } else {
      for (const dependency of passport.blocked_by) {
        if (!isCardId(dependency)) {
          errors.push(
            `blocked_by: «${displayValue(dependency)}» — не id из трёх цифр`,
          )
          continue
        }
        if (dependency === id) {
          errors.push('blocked_by не может ссылаться на саму карточку')
        } else if (!context.idIndex.has(dependency)) {
          errors.push(`blocked_by ссылается на несуществующий id ${dependency}`)
        }
      }
    }
  }
  if (isCardId(id)) {
    const cycle = findBlockedByCycle(id, context.blockedById)
    if (cycle) {
      errors.push(`blocked_by образует цикл: ${cycle.join(' → ')}`)
    }
  }
  return errors
}

/**
 * Проверяет карточку по правилам стандарта канбана.
 * @param {KanbanCard} card
 * @param {{ idIndex: Map<string, KanbanCard[]>, blockedById: Map<string, string[]> }} context
 * @returns {string[]}
 */
export function validateCard(card, context) {
  const errors = []
  if (!card.passport) {
    errors.push('нет паспорта: файл должен начинаться с YAML-блока между ---')
    return errors
  }
  errors.push(...card.passportErrors)
  const passport = card.passport
  for (const field of PASSPORT_FIELDS) {
    if (!(field in passport)) {
      errors.push(`нет обязательного поля «${field}»`)
    }
  }
  if (!card.folderId) {
    errors.push(
      `имя папки «${card.folderName}» должно иметь вид <id>--<slug>: три цифры, «--», kebab-case`,
    )
  }
  const id = passport.id
  if (!isCardId(id)) {
    errors.push(`id должен состоять из трёх цифр: «${displayValue(id)}»`)
  } else if (card.folderId && id !== card.folderId) {
    errors.push(`id ${id} не совпадает с префиксом папки ${card.folderId}`)
  }
  const title = passport.title
  const heading = findTitleHeading(card.body)
  if (typeof title !== 'string' || title.trim() === '') {
    errors.push('title должен быть непустой строкой')
  } else if (heading === null) {
    errors.push('в карточке нет заголовка «# <title>»')
  } else if (heading !== title) {
    errors.push(`title «${title}» не совпадает с заголовком «${heading}»`)
  }
  if (!OWNER_ROLES.includes(String(passport.owner))) {
    errors.push(`owner «${displayValue(passport.owner)}» вне словаря ролей`)
  }
  const status = passport.status
  if (!STATUSES.includes(String(status))) {
    errors.push(`status «${displayValue(status)}» вне словаря статусов`)
  } else if (
    STATUS_COLUMN[/** @type {keyof typeof STATUS_COLUMN} */ (status)] !==
    card.column
  ) {
    errors.push(
      `status ${status} должен лежать в колонке ${STATUS_COLUMN[/** @type {keyof typeof STATUS_COLUMN} */ (status)]}, а не в ${card.column}`,
    )
  }
  if (!PRIORITIES.includes(String(passport.priority))) {
    errors.push(
      `priority «${displayValue(passport.priority)}» вне словаря приоритетов`,
    )
  }
  for (const field of ['created', 'updated']) {
    if (field in passport && !isDateString(passport[field])) {
      errors.push(
        `${field} должен быть датой YYYY-MM-DD: «${displayValue(passport[field])}»`,
      )
    }
  }
  const awaiting = passport.awaiting
  if ('awaiting' in passport && awaiting !== null) {
    if (typeof awaiting !== 'string' || !OWNER_ROLES.includes(awaiting)) {
      errors.push(`awaiting «${displayValue(awaiting)}» вне словаря ролей`)
    }
    if (status !== 'awaiting') {
      errors.push('awaiting допустим только при status: awaiting')
    }
  } else if (status === 'awaiting') {
    errors.push(
      'при status: awaiting нужно указать awaiting — роль, которой ждём',
    )
  }
  if ('next' in passport) {
    if (typeof passport.next !== 'string') {
      errors.push('next должен быть строкой')
    } else if (/[\r\n]/.test(passport.next)) {
      errors.push('next должен быть одной строкой')
    }
  }
  errors.push(...validateLinks(card, context))
  if (
    (status === 'review' || status === 'done') &&
    !hasReportSection(card.body)
  ) {
    errors.push(`раздел «## Отчёт» обязателен при status: ${status}`)
  }
  return errors
}

/**
 * Проверяет весь канбан и возвращает ошибки и сводку по карточкам.
 * @param {string} tasksDir
 * @returns {{ cards: KanbanCard[], errors: { path: string, message: string }[], summary: { total: number, tasks: number, epics: number } }}
 */
export function checkKanban(tasksDir) {
  const cards = readCards(tasksDir)
  const idIndex = buildIdIndex(cards)
  const graph = buildBlockedByGraph(cards)
  /** @type {{ path: string, message: string }[]} */
  const errors = []
  for (const card of cards) {
    for (const message of validateCard(card, { idIndex, blockedById: graph })) {
      errors.push({ path: card.relativePath, message })
    }
    const id = card.passport?.id
    if (typeof id === 'string') {
      const sameId = idIndex.get(id) ?? []
      if (sameId.length > 1) {
        const others = sameId
          .filter((other) => other !== card)
          .map((other) => other.relativePath)
        errors.push({
          path: card.relativePath,
          message: `дубль id ${id}: также в ${others.join(', ')}`,
        })
      }
    }
  }
  return {
    cards,
    errors,
    summary: {
      total: cards.length,
      tasks: cards.filter((card) => card.kind === 'task').length,
      epics: cards.filter((card) => card.kind === 'epic').length,
    },
  }
}

/**
 * Проверяет, нужно ли заключить строку в двойные кавычки при записи YAML.
 * @param {string} value
 * @returns {boolean}
 */
export function needsQuoting(value) {
  if (value === '') {
    return true
  }
  if (/^\s|\s$/.test(value)) {
    return true
  }
  if (value === 'null' || value === 'true' || value === 'false') {
    return true
  }
  if (value.includes(': ') || value.includes(' #') || value.endsWith(':')) {
    return true
  }
  if (/[`"'\\]/.test(value)) {
    return true
  }
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(value)) {
    return true
  }
  return /[\r\n]/.test(value)
}

/**
 * Записывает строковое значение паспорта с нужным экранированием.
 * @param {string} value
 * @returns {string}
 */
function formatYamlString(value) {
  return needsQuoting(value) ? JSON.stringify(value) : value
}

/**
 * Записывает значение поля паспорта в YAML.
 * @param {string} field
 * @param {unknown} value
 * @returns {string}
 */
function formatPassportValue(field, value) {
  if (field === 'blocked_by') {
    const items = Array.isArray(value) ? value.map((item) => String(item)) : []
    return `[${items.join(', ')}]`
  }
  if (value === null || value === undefined) {
    return 'null'
  }
  return formatYamlString(String(value))
}

/**
 * Сериализует паспорт в YAML-блок между --- в каноническом порядке полей.
 * @param {Record<string, unknown>} passport
 * @returns {string}
 */
export function serializePassport(passport) {
  const lines = ['---']
  for (const field of PASSPORT_FIELDS) {
    lines.push(`${field}: ${formatPassportValue(field, passport[field])}`)
  }
  lines.push('---')
  return lines.join('\n')
}

/** Таблица транслитерации русских букв в латиницу. */
const TRANSLITERATION = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'e',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'ch',
  ш: 'sh',
  щ: 'sch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
}

/**
 * Строит slug папки из названия: транслитерация RU→latin, kebab-case, нижний регистр.
 * @param {string} title
 * @returns {string}
 */
export function slugify(title) {
  let latin = ''
  for (const char of title.toLowerCase()) {
    latin += char in TRANSLITERATION ? TRANSLITERATION[char] : char
  }
  return latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/**
 * Собирает содержимое новой карточки по шаблону стандарта 021.
 * @param {Record<string, unknown>} passport
 * @returns {string}
 */
export function buildNewCardContent(passport) {
  return `${serializePassport(passport)}

# ${String(passport.title)}

## Вход

От кого: …, дата. Дословно: «…».

## Цель

…

## Критерии приёмки

- [ ] …
`
}

/**
 * Атомарно записывает файл: сначала во временный рядом, затем переименовывает.
 * @param {string} filePath
 * @param {string} content
 * @returns {void}
 */
function writeFileAtomic(filePath, content) {
  const tempPath = `${filePath}.${process.pid}.tmp`
  try {
    writeFileSync(tempPath, content, 'utf8')
    renameSync(tempPath, filePath)
  } catch (error) {
    rmSync(tempPath, { force: true })
    throw error
  }
}

/**
 * Приводит значение к строке для таблиц и сообщений; пустое — прочерк.
 * @param {unknown} value
 * @returns {string}
 */
export function displayValue(value) {
  if (value === null || value === undefined || value === '') {
    return '—'
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? '—' : value.join(', ')
  }
  return String(value)
}

/**
 * Превращает карточку в объект для --json: поля паспорта, path и kind.
 * @param {KanbanCard} card
 * @returns {Record<string, unknown>}
 */
export function cardToJson(card) {
  const passport = card.passport ?? {}
  /** @type {Record<string, unknown>} */
  const result = {}
  for (const field of PASSPORT_FIELDS) {
    result[field] = field in passport ? passport[field] : null
  }
  result.path = card.relativePath
  result.kind = card.kind
  return result
}

/**
 * Отбирает карточки по фильтрам list/mine и сортирует по возрастанию id.
 * @param {KanbanCard[]} cards
 * @param {{ owner?: string, status?: string, awaiting?: string, priority?: string, epic?: string }} filters
 * @returns {KanbanCard[]}
 */
export function filterCards(cards, filters) {
  return cards
    .filter((card) => {
      const passport = card.passport
      if (!passport) {
        return false
      }
      if (filters.owner !== undefined && passport.owner !== filters.owner) {
        return false
      }
      if (filters.status !== undefined && passport.status !== filters.status) {
        return false
      }
      if (
        filters.awaiting !== undefined &&
        passport.awaiting !== filters.awaiting
      ) {
        return false
      }
      if (
        filters.priority !== undefined &&
        passport.priority !== filters.priority
      ) {
        return false
      }
      if (filters.epic !== undefined && passport.epic !== filters.epic) {
        return false
      }
      return true
    })
    .sort(compareCards)
}

/**
 * Собирает текстовую таблицу с выравниванием колонок по ширине содержимого.
 * @param {string[]} headers
 * @param {string[][]} rows
 * @returns {string}
 */
export function formatTable(headers, rows) {
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => (row[index] ?? '').length)),
  )
  /** @param {string[]} cells */
  const formatRow = (cells) =>
    cells
      .map((cell, index) => cell.padEnd(widths[index]))
      .join('  ')
      .trimEnd()
  return [formatRow(headers), ...rows.map(formatRow)].join('\n')
}

/**
 * Форматирует список карточек для консольного вывода list/mine.
 * @param {KanbanCard[]} cards
 * @returns {string}
 */
export function formatCardList(cards) {
  const headers = ['ID', 'СТАТУС', 'ВЛАДЕЛЕЦ', 'ПРИОРИТЕТ', 'ЖДЁТ', 'НАЗВАНИЕ']
  const rows = cards.map((card) => {
    const passport = card.passport ?? {}
    return [
      displayValue(passport.id),
      displayValue(passport.status),
      displayValue(passport.owner),
      displayValue(passport.priority),
      displayValue(passport.awaiting),
      displayValue(passport.title),
    ]
  })
  return formatTable(headers, rows)
}

/**
 * Экранирует значение для ячейки markdown-таблицы.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeTableCell(value) {
  return displayValue(value)
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
}

/**
 * Собирает markdown сводного индекса без даты генерации — результат детерминирован.
 * @param {KanbanCard[]} cards
 * @returns {string}
 */
export function buildIndexMarkdown(cards) {
  const sorted = cards
    .filter((card) => card.passport !== null)
    .slice()
    .sort(compareCards)
  const mainRows = sorted.map((card) => {
    const passport = card.passport ?? {}
    return [
      escapeTableCell(passport.id),
      escapeTableCell(passport.title),
      escapeTableCell(passport.status),
      escapeTableCell(passport.owner),
      escapeTableCell(passport.priority),
      escapeTableCell(passport.awaiting),
      escapeTableCell(passport.next),
    ]
  })
  const awaitingRows = sorted
    .filter((card) => card.passport?.status === 'awaiting')
    .map((card) => {
      const passport = card.passport ?? {}
      return [
        escapeTableCell(passport.id),
        escapeTableCell(passport.title),
        escapeTableCell(passport.awaiting),
        escapeTableCell(passport.next),
        escapeTableCell(passport.updated),
      ]
    })
  const lines = [
    '# Сводный индекс задач',
    '',
    'Генерируется командой `pnpm tasks index`, руками не править.',
    '',
    '| ID | Название | Статус | Владелец | Приоритет | Ждёт | Дальше |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...mainRows.map((row) => `| ${row.join(' | ')} |`),
    '',
    '## Ждём решений',
    '',
    '| ID | Название | Ждёт | Дальше | Обновлено |',
    '| --- | --- | --- | --- | --- |',
    ...awaitingRows.map((row) => `| ${row.join(' | ')} |`),
  ]
  if (awaitingRows.length === 0) {
    lines.push('', 'Карточек, ожидающих решений, нет.')
  }
  return `${lines.join('\n')}\n`
}

/**
 * Пересобирает `.project/tasks/INDEX.md`, не трогая файл без изменений.
 * @param {string} tasksDir
 * @returns {{ filePath: string, changed: boolean }}
 */
export function writeIndex(tasksDir) {
  const content = buildIndexMarkdown(readCards(tasksDir))
  const filePath = path.join(tasksDir, 'INDEX.md')
  const previous = existsSync(filePath) ? readFileSync(filePath, 'utf8') : null
  if (previous !== content) {
    writeFileAtomic(filePath, content)
  }
  return { filePath, changed: previous !== content }
}

/**
 * Сообщает, является ли значение допустимым для фильтра команд list/mine.
 * @param {string} flag
 * @param {string} value
 * @param {string[]} dictionary
 * @param {string[]} errors
 * @returns {boolean}
 */
function acceptFilterValue(flag, value, dictionary, errors) {
  if (dictionary.includes(value)) {
    return true
  }
  errors.push(
    `неизвестное значение ${flag}: «${value}»; допустимо: ${dictionary.join(', ')}`,
  )
  return false
}

/**
 * Меняет поля паспорта карточки и при смене статуса переносит папку в нужную колонку.
 * Все проверки выполняются до записи: при любой ошибке файлы и папки не меняются.
 * @param {string} tasksDir
 * @param {string} id
 * @param {Record<string, string>} updates
 * @param {{ today?: string }} [options]
 * @returns {{ ok: boolean, errors: string[], path?: string, moved?: boolean }}
 */
export function setCard(tasksDir, id, updates, options = {}) {
  const today = options.today ?? formatDate()
  const cards = readCards(tasksDir)
  const matches = cards.filter((card) => card.passport?.id === id)
  if (matches.length === 0) {
    return { ok: false, errors: [`карточка ${id} не найдена`] }
  }
  if (matches.length > 1) {
    return {
      ok: false,
      errors: [
        `id ${id} встречается несколько раз: ${matches.map((card) => card.relativePath).join(', ')}`,
      ],
    }
  }
  const card = matches[0]
  if (!card.passport) {
    return { ok: false, errors: [`${card.relativePath}: нет паспорта`] }
  }
  const errors = []
  /** @type {Record<string, unknown>} */
  const passport = { ...card.passport }
  let explicitAwaiting = false
  for (const [key, raw] of Object.entries(updates)) {
    if (!EDITABLE_FIELDS.includes(key)) {
      errors.push(
        key === 'id' ? 'id менять нельзя' : `поле «${key}» менять нельзя`,
      )
      continue
    }
    switch (key) {
      case 'owner':
        if (!OWNER_ROLES.includes(raw)) {
          errors.push(`owner «${raw}» вне словаря ролей`)
        } else {
          passport.owner = raw
        }
        break
      case 'status':
        if (!STATUSES.includes(raw)) {
          errors.push(`status «${raw}» вне словаря статусов`)
        } else {
          passport.status = raw
        }
        break
      case 'priority':
        if (!PRIORITIES.includes(raw)) {
          errors.push(`priority «${raw}» вне словаря приоритетов`)
        } else {
          passport.priority = raw
        }
        break
      case 'next':
        if (/[\r\n]/.test(raw)) {
          errors.push('next должен быть одной строкой')
        } else {
          passport.next = raw
        }
        break
      case 'awaiting':
        explicitAwaiting = true
        if (raw === 'null') {
          passport.awaiting = null
        } else if (!OWNER_ROLES.includes(raw)) {
          errors.push(`awaiting «${raw}» вне словаря ролей`)
        } else {
          passport.awaiting = raw
        }
        break
      case 'epic':
        passport.epic = raw === 'null' ? null : raw
        break
      case 'blocked_by': {
        const items =
          raw.trim() === '' ? [] : raw.split(',').map((item) => item.trim())
        passport.blocked_by = [...new Set(items)]
        break
      }
      default:
        break
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors }
  }
  if (
    passport.status !== 'awaiting' &&
    !explicitAwaiting &&
    card.passport.status === 'awaiting'
  ) {
    passport.awaiting = null
  }
  passport.updated = today
  passport.id = card.passport.id
  const status = String(passport.status)
  const targetColumn =
    STATUS_COLUMN[/** @type {keyof typeof STATUS_COLUMN} */ (status)] ??
    card.column
  const targetDir = path.join(tasksDir, targetColumn, card.folderName)
  const moved = path.resolve(targetDir) !== path.resolve(card.dir)
  if (moved && existsSync(targetDir)) {
    return {
      ok: false,
      errors: [`в колонке ${targetColumn} уже есть папка ${card.folderName}`],
    }
  }
  /** @type {KanbanCard} */
  const virtualCard = {
    ...card,
    column: targetColumn,
    passport,
    passportErrors: [],
  }
  const idIndex = buildIdIndex(cards)
  const graph = buildBlockedByGraph(cards, {
    id,
    blockedBy: Array.isArray(passport.blocked_by)
      ? passport.blocked_by.filter((item) => typeof item === 'string')
      : [],
  })
  const validationErrors = validateCard(virtualCard, {
    idIndex,
    blockedById: graph,
  })
  if (validationErrors.length > 0) {
    return {
      ok: false,
      errors: validationErrors.map(
        (message) => `${card.relativePath}: ${message}`,
      ),
    }
  }
  const split = splitCardContent(card.content)
  const newContent = `${serializePassport(passport)}\n${split ? split.body : card.body}`
  try {
    writeFileAtomic(card.filePath, newContent)
    if (moved) {
      renameSync(card.dir, targetDir)
    }
  } catch (error) {
    try {
      writeFileAtomic(card.filePath, card.content)
    } catch {
      // исходное содержимое уже не восстановить — сообщаем исходную ошибку
    }
    return {
      ok: false,
      errors: [`не удалось записать карточку: ${String(error)}`],
    }
  }
  return {
    ok: true,
    errors: [],
    path: moved
      ? `${targetColumn}/${card.folderName}/${card.fileName}`
      : card.relativePath,
    moved,
  }
}

/**
 * Создаёт новую карточку в колонке `_backlog` со следующим свободным id.
 * @param {string} tasksDir
 * @param {{ title: string, owner?: string, priority?: string, epic?: string | null, today?: string }} input
 * @returns {{ ok: boolean, errors: string[], id?: string, path?: string }}
 */
export function createCard(tasksDir, input) {
  const errors = []
  const title = (input.title ?? '').trim()
  if (title === '') {
    errors.push('название не может быть пустым')
  }
  if (/[\r\n]/.test(title)) {
    errors.push('название должно быть одной строкой')
  }
  const owner = input.owner
  if (!owner) {
    errors.push('--owner обязателен')
  } else if (!OWNER_ROLES.includes(owner)) {
    errors.push(`owner «${owner}» вне словаря ролей`)
  }
  const priority = input.priority ?? 'P2'
  if (!PRIORITIES.includes(priority)) {
    errors.push(`priority «${priority}» вне словаря приоритетов`)
  }
  const epic = input.epic ?? null
  if (epic !== null && !isCardId(epic)) {
    errors.push(`epic должен быть id из трёх цифр: «${epic}»`)
  }
  if (errors.length > 0) {
    return { ok: false, errors }
  }
  const cards = readCards(tasksDir)
  const idIndex = buildIdIndex(cards)
  if (epic !== null && !idIndex.has(epic)) {
    errors.push(`epic ${epic} ссылается на несуществующий id`)
  }
  let maxId = 0
  for (const card of cards) {
    const id = card.passport?.id
    if (isCardId(id)) {
      maxId = Math.max(maxId, Number(id))
    }
  }
  if (maxId >= 999) {
    errors.push('свободные id закончились: максимум 999')
  }
  const slug = slugify(title)
  if (slug === '') {
    errors.push('не удалось построить slug из названия')
  }
  if (errors.length > 0) {
    return { ok: false, errors }
  }
  const id = String(maxId + 1).padStart(3, '0')
  const today = input.today ?? formatDate()
  const folderName = `${id}--${slug}`
  const dir = path.join(tasksDir, '_backlog', folderName)
  if (existsSync(dir)) {
    return { ok: false, errors: [`папка ${folderName} уже существует`] }
  }
  /** @type {Record<string, unknown>} */
  const passport = {
    id,
    title,
    owner,
    status: 'backlog',
    priority,
    created: today,
    updated: today,
    awaiting: null,
    next: 'что сделать первым',
    epic,
    blocked_by: [],
  }
  const content = buildNewCardContent(passport)
  const split = splitCardContent(content)
  /** @type {KanbanCard} */
  const virtualCard = {
    tasksDir,
    column: '_backlog',
    folderName,
    folderId: id,
    dir,
    fileName: 'task.md',
    filePath: path.join(dir, 'task.md'),
    relativePath: `_backlog/${folderName}/task.md`,
    kind: 'task',
    content,
    body: split ? split.body : content,
    passport,
    passportErrors: [],
  }
  const graph = buildBlockedByGraph(cards, { id, blockedBy: [] })
  const validationErrors = validateCard(virtualCard, {
    idIndex,
    blockedById: graph,
  })
  if (validationErrors.length > 0) {
    return { ok: false, errors: validationErrors }
  }
  mkdirSync(dir, { recursive: true })
  try {
    writeFileAtomic(virtualCard.filePath, content)
  } catch (error) {
    rmSync(dir, { recursive: true, force: true })
    return {
      ok: false,
      errors: [`не удалось создать карточку: ${String(error)}`],
    }
  }
  return { ok: true, errors: [], id, path: virtualCard.relativePath }
}

/**
 * Разбирает аргументы команды на позиционные значения, флаги со значением и булевы флаги.
 * @param {string[]} args
 * @param {{ valueFlags?: string[], booleanFlags?: string[] }} [spec]
 * @returns {{ positionals: string[], values: Record<string, string>, flags: Record<string, boolean>, errors: string[] }}
 */
export function parseCommandArgs(args, spec = {}) {
  const valueFlags = new Set(spec.valueFlags ?? [])
  const booleanFlags = new Set(spec.booleanFlags ?? [])
  /** @type {string[]} */
  const positionals = []
  /** @type {Record<string, string>} */
  const values = {}
  /** @type {Record<string, boolean>} */
  const flags = {}
  /** @type {string[]} */
  const errors = []
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (!arg.startsWith('--')) {
      positionals.push(arg)
      continue
    }
    const equalsIndex = arg.indexOf('=')
    const name = equalsIndex === -1 ? arg.slice(2) : arg.slice(2, equalsIndex)
    if (booleanFlags.has(name)) {
      if (equalsIndex !== -1) {
        errors.push(`флаг --${name} не принимает значение`)
      } else {
        flags[name] = true
      }
      continue
    }
    if (!valueFlags.has(name)) {
      errors.push(`неизвестный флаг --${name}`)
      continue
    }
    if (equalsIndex !== -1) {
      values[name] = arg.slice(equalsIndex + 1)
      continue
    }
    const next = args[index + 1]
    if (next === undefined || next.startsWith('--')) {
      errors.push(`флаг --${name} требует значения`)
      continue
    }
    values[name] = next
    index += 1
  }
  return { positionals, values, flags, errors }
}

/**
 * Печатает сообщения об ошибке в stderr и возвращает код 1.
 * @param {string[]} messages
 * @param {{ writeError: (line: string) => void }} io
 * @returns {number}
 */
function failWithErrors(messages, io) {
  for (const message of messages) {
    io.writeError(message)
  }
  return 1
}

/**
 * Выполняет команду `list` и печатает таблицу или JSON.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @returns {number}
 */
function runListCommand(tasksDir, args, io) {
  const parsed = parseCommandArgs(args, {
    valueFlags: ['owner', 'status', 'awaiting', 'priority', 'epic'],
    booleanFlags: ['json'],
  })
  const errors = [...parsed.errors]
  if (parsed.positionals.length > 0) {
    errors.push(`лишние аргументы: ${parsed.positionals.join(' ')}`)
  }
  /** @type {{ owner?: string, status?: string, awaiting?: string, priority?: string, epic?: string }} */
  const filters = {}
  if (
    parsed.values.owner !== undefined &&
    acceptFilterValue('--owner', parsed.values.owner, OWNER_ROLES, errors)
  ) {
    filters.owner = parsed.values.owner
  }
  if (
    parsed.values.status !== undefined &&
    acceptFilterValue('--status', parsed.values.status, STATUSES, errors)
  ) {
    filters.status = parsed.values.status
  }
  if (
    parsed.values.awaiting !== undefined &&
    acceptFilterValue('--awaiting', parsed.values.awaiting, OWNER_ROLES, errors)
  ) {
    filters.awaiting = parsed.values.awaiting
  }
  if (
    parsed.values.priority !== undefined &&
    acceptFilterValue('--priority', parsed.values.priority, PRIORITIES, errors)
  ) {
    filters.priority = parsed.values.priority
  }
  if (parsed.values.epic !== undefined) {
    if (isCardId(parsed.values.epic)) {
      filters.epic = parsed.values.epic
    } else {
      errors.push(
        `неизвестное значение --epic: «${parsed.values.epic}» — нужен id из трёх цифр`,
      )
    }
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const cards = filterCards(readCards(tasksDir), filters)
  io.write(
    parsed.flags.json
      ? JSON.stringify(cards.map(cardToJson), null, 2)
      : formatCardList(cards),
  )
  return 0
}

/**
 * Выполняет команду `mine`: то же, что `list --owner <role>`.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @returns {number}
 */
function runMineCommand(tasksDir, args, io) {
  const parsed = parseCommandArgs(args, {
    valueFlags: ['status', 'awaiting', 'priority', 'epic'],
    booleanFlags: ['json'],
  })
  const errors = [...parsed.errors]
  const [role, ...rest] = parsed.positionals
  if (!role) {
    errors.push('mine: укажите роль, например «pnpm tasks mine cto»')
  } else if (!OWNER_ROLES.includes(role)) {
    errors.push(
      `неизвестная роль «${role}»; допустимо: ${OWNER_ROLES.join(', ')}`,
    )
  }
  if (rest.length > 0) {
    errors.push(`лишние аргументы: ${rest.join(' ')}`)
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const filters = { owner: role }
  if (
    parsed.values.status !== undefined &&
    STATUSES.includes(parsed.values.status)
  ) {
    filters.status = parsed.values.status
  } else if (parsed.values.status !== undefined) {
    return failWithErrors(
      [`неизвестное значение --status: «${parsed.values.status}»`],
      io,
    )
  }
  if (
    parsed.values.priority !== undefined &&
    PRIORITIES.includes(parsed.values.priority)
  ) {
    filters.priority = parsed.values.priority
  } else if (parsed.values.priority !== undefined) {
    return failWithErrors(
      [`неизвестное значение --priority: «${parsed.values.priority}»`],
      io,
    )
  }
  if (
    parsed.values.awaiting !== undefined &&
    OWNER_ROLES.includes(parsed.values.awaiting)
  ) {
    filters.awaiting = parsed.values.awaiting
  } else if (parsed.values.awaiting !== undefined) {
    return failWithErrors(
      [`неизвестное значение --awaiting: «${parsed.values.awaiting}»`],
      io,
    )
  }
  if (parsed.values.epic !== undefined) {
    if (!isCardId(parsed.values.epic)) {
      return failWithErrors(
        [`неизвестное значение --epic: «${parsed.values.epic}»`],
        io,
      )
    }
    filters.epic = parsed.values.epic
  }
  const cards = filterCards(readCards(tasksDir), filters)
  io.write(
    parsed.flags.json
      ? JSON.stringify(cards.map(cardToJson), null, 2)
      : formatCardList(cards),
  )
  return 0
}

/**
 * Выполняет команду `show`: паспорт, путь и текст карточки.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @returns {number}
 */
function runShowCommand(tasksDir, args, io) {
  const parsed = parseCommandArgs(args, { booleanFlags: ['json'] })
  const errors = [...parsed.errors]
  const [id] = parsed.positionals
  if (!id) {
    errors.push('show: укажите id карточки, например «pnpm tasks show 021»')
  } else if (!isCardId(id)) {
    errors.push(`id должен состоять из трёх цифр: «${id}»`)
  }
  if (parsed.positionals.length > 1) {
    errors.push(`лишние аргументы: ${parsed.positionals.slice(1).join(' ')}`)
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const matches = readCards(tasksDir).filter((card) => card.passport?.id === id)
  if (matches.length === 0) {
    return failWithErrors([`карточка ${id} не найдена`], io)
  }
  if (matches.length > 1) {
    return failWithErrors(
      [
        `id ${id} встречается несколько раз: ${matches.map((card) => card.relativePath).join(', ')}`,
      ],
      io,
    )
  }
  const card = matches[0]
  if (parsed.flags.json) {
    io.write(JSON.stringify(cardToJson(card), null, 2))
    return 0
  }
  const body = card.body.replace(/^\r?\n+/, '')
  io.write(
    `${serializePassport(card.passport ?? {})}\nkind: ${card.kind}\npath: ${card.relativePath}\n\n${body}`,
  )
  return 0
}

/**
 * Выполняет команду `set`.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @param {{ today?: string }} options
 * @returns {number}
 */
function runSetCommand(tasksDir, args, io, options) {
  const parsed = parseCommandArgs(args)
  const errors = [...parsed.errors]
  const [id, ...assignments] = parsed.positionals
  if (!id) {
    errors.push(
      'set: укажите id карточки и поля, например «pnpm tasks set 021 status=review»',
    )
  } else if (!isCardId(id)) {
    errors.push(`id должен состоять из трёх цифр: «${id}»`)
  }
  if (assignments.length === 0) {
    errors.push('set: укажите что изменить, например priority=P1')
  }
  /** @type {Record<string, string>} */
  const updates = {}
  for (const assignment of assignments) {
    const equalsIndex = assignment.indexOf('=')
    if (equalsIndex === -1) {
      errors.push(`ожидается key=value, получено «${assignment}»`)
      continue
    }
    updates[assignment.slice(0, equalsIndex)] = assignment.slice(
      equalsIndex + 1,
    )
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const result = setCard(tasksDir, id, updates, { today: options.today })
  if (!result.ok) {
    return failWithErrors(result.errors, io)
  }
  io.write(
    result.moved
      ? `Карточка ${id} обновлена, папка перенесена: ${result.path}`
      : `Карточка ${id} обновлена: ${result.path}`,
  )
  return 0
}

/**
 * Выполняет команду `new`.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @param {{ today?: string }} options
 * @returns {number}
 */
function runNewCommand(tasksDir, args, io, options) {
  const parsed = parseCommandArgs(args, {
    valueFlags: ['owner', 'priority', 'epic'],
  })
  const errors = [...parsed.errors]
  const title = parsed.positionals.join(' ').trim()
  if (title === '') {
    errors.push(
      'new: укажите название карточки: pnpm tasks new "Название" --owner cto',
    )
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const result = createCard(tasksDir, {
    title,
    owner: parsed.values.owner,
    priority: parsed.values.priority,
    epic: parsed.values.epic === 'null' ? null : parsed.values.epic,
    today: options.today,
  })
  if (!result.ok) {
    return failWithErrors(result.errors, io)
  }
  io.write(`Создана карточка ${result.id}: ${result.path}`)
  return 0
}

/**
 * Выполняет команду `index`.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @returns {number}
 */
function runIndexCommand(tasksDir, args, io) {
  const parsed = parseCommandArgs(args)
  const errors = [...parsed.errors]
  if (parsed.positionals.length > 0) {
    errors.push(`лишние аргументы: ${parsed.positionals.join(' ')}`)
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const cards = readCards(tasksDir)
  for (const card of cards) {
    if (!card.passport) {
      io.writeError(
        `${card.relativePath}: нет паспорта — карточка пропущена в INDEX.md`,
      )
    }
  }
  const result = writeIndex(tasksDir)
  io.write(result.changed ? 'INDEX.md обновлён' : 'INDEX.md актуален')
  return 0
}

/**
 * Выполняет команду `check`.
 * @param {string} tasksDir
 * @param {string[]} args
 * @param {{ write: (line: string) => void, writeError: (line: string) => void }} io
 * @returns {number}
 */
function runCheckCommand(tasksDir, args, io) {
  const parsed = parseCommandArgs(args)
  const errors = [...parsed.errors]
  if (parsed.positionals.length > 0) {
    errors.push(`лишние аргументы: ${parsed.positionals.join(' ')}`)
  }
  if (errors.length > 0) {
    return failWithErrors(errors, io)
  }
  const result = checkKanban(tasksDir)
  if (result.errors.length > 0) {
    for (const error of result.errors) {
      io.writeError(`${error.path}: ${error.message}`)
    }
    io.writeError(
      `Ошибок: ${result.errors.length}. Карточек: ${result.summary.total} (задач: ${result.summary.tasks}, эпиков: ${result.summary.epics})`,
    )
    return 1
  }
  io.write(
    `Проверено карточек: ${result.summary.total} (задач: ${result.summary.tasks}, эпиков: ${result.summary.epics}). Ошибок нет.`,
  )
  return 0
}

/**
 * Выполняет CLI канбана с переданными аргументами и возвращает код возврата.
 * @param {string[]} argv аргументы после имени скрипта
 * @param {{ cwd?: string, today?: string, stdout?: (line: string) => void, stderr?: (line: string) => void }} [options]
 * @returns {number}
 */
export function runCli(argv, options = {}) {
  const cwd = options.cwd ?? process.cwd()
  const tasksDir = path.join(cwd, '.project', 'tasks')
  const io = {
    write: options.stdout ?? ((line) => console.log(line)),
    writeError: options.stderr ?? ((line) => console.error(line)),
  }
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    io.write(HELP_TEXT)
    return 0
  }
  const [command, ...rest] = argv
  switch (command) {
    case 'list':
      return runListCommand(tasksDir, rest, io)
    case 'mine':
      return runMineCommand(tasksDir, rest, io)
    case 'show':
      return runShowCommand(tasksDir, rest, io)
    case 'set':
      return runSetCommand(tasksDir, rest, io, { today: options.today })
    case 'new':
      return runNewCommand(tasksDir, rest, io, { today: options.today })
    case 'index':
      return runIndexCommand(tasksDir, rest, io)
    case 'check':
      return runCheckCommand(tasksDir, rest, io)
    default:
      io.writeError(`Неизвестная команда: ${command}`)
      io.writeError(HELP_TEXT)
      return 1
  }
}

const scriptPath = fileURLToPath(import.meta.url)
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invokedPath === scriptPath) {
  process.exitCode = runCli(process.argv.slice(2))
}
