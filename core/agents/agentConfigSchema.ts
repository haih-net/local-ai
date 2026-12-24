/** Тип элемента формы настроек агента. */
export type AgentConfigFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'list'
  | 'provider'
  | 'model'

/** Вариант выпадающего списка настроек агента. */
export interface AgentConfigOption {
  readonly value: string
  readonly label: string
}

/** Описание одного поля настроек агента. */
export interface AgentConfigFieldSchema {
  /** Путь к значению в документе config.toml. */
  readonly path: readonly string[]
  readonly label: string
  readonly description: string
  readonly type: AgentConfigFieldType
  readonly options?: readonly AgentConfigOption[]
  readonly placeholder?: string
}

/** Группа полей формы, объединённых смыслом «Общие», «Доступы» и т.п. */
export interface AgentConfigGroupSchema {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly fields: readonly AgentConfigFieldSchema[]
}

/** Ключ записи коллекции: поле элемента массива или имя таблицы словаря. */
export type AgentConfigCollectionKey =
  | {
      readonly kind: 'field'
      readonly field: string
      readonly label: string
      readonly placeholder: string
    }
  | {
      readonly kind: 'entry'
      readonly label: string
      readonly placeholder: string
    }

/** Предустановка записи коллекции, например провайдера Polza.ai. */
export interface AgentConfigCollectionPreset {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly values: Readonly<Record<string, string | number | boolean>>
}

/** Описание коллекции записей: массива таблиц или словаря таблиц. */
export interface AgentConfigCollectionSchema {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly kind: 'array' | 'map'
  readonly path: readonly string[]
  readonly key: AgentConfigCollectionKey
  /** Пути полей записи относительно самой записи. */
  readonly fields: readonly AgentConfigFieldSchema[]
  readonly presets?: readonly AgentConfigCollectionPreset[]
}

/** Полное описание настроек агента для построения формы и проверки документа. */
export interface AgentConfigSchema {
  readonly groups: readonly AgentConfigGroupSchema[]
  readonly collections: readonly AgentConfigCollectionSchema[]
}

/** Варианты глубины рассуждений Codex. */
const reasoningOptions: readonly AgentConfigOption[] = [
  { value: 'low', label: 'Низкая' },
  { value: 'medium', label: 'Средняя' },
  { value: 'high', label: 'Высокая' },
  { value: 'xhigh', label: 'Очень высокая' },
]

/** Варианты политики подтверждений действий агента. */
const approvalPolicyOptions: readonly AgentConfigOption[] = [
  { value: 'untrusted', label: 'Только проверенные действия' },
  { value: 'on-failure', label: 'Подтверждать при ошибке' },
  { value: 'on-request', label: 'По запросу агента' },
  { value: 'never', label: 'Никогда не подтверждать' },
]

/** Варианты режима песочницы Codex. */
const sandboxModeOptions: readonly AgentConfigOption[] = [
  { value: 'read-only', label: 'Только чтение' },
  { value: 'workspace-write', label: 'Запись в рабочем каталоге' },
  { value: 'danger-full-access', label: 'Полный доступ' },
]

/** Варианты поиска в интернете. */
const webSearchOptions: readonly AgentConfigOption[] = [
  { value: 'live', label: 'Живой поиск' },
  { value: 'disabled', label: 'Отключён' },
]

/** Варианты протокола API провайдера модели. */
const wireApiOptions: readonly AgentConfigOption[] = [
  { value: 'responses', label: 'Responses API' },
  { value: 'chat', label: 'Chat Completions' },
]

/** Варианты доверия проекту. */
const trustLevelOptions: readonly AgentConfigOption[] = [
  { value: 'trusted', label: 'Доверенный' },
  { value: 'untrusted', label: 'Недоверенный' },
]

/** Варианты объёма сводки рассуждений. */
const reasoningSummaryOptions: readonly AgentConfigOption[] = [
  { value: 'auto', label: 'Автоматически' },
  { value: 'concise', label: 'Кратко' },
  { value: 'detailed', label: 'Подробно' },
  { value: 'none', label: 'Без сводки' },
]

/** Варианты того, кто проверяет запросы подтверждений. */
const approvalsReviewerOptions: readonly AgentConfigOption[] = [
  { value: 'user', label: 'Пользователь' },
  { value: 'auto_review', label: 'Автопроверка' },
  { value: 'guardian_subagent', label: 'Отдельный субагент' },
]

/** Описание настроек агента, доступных редактору конфигурации. */
export const agentConfigSchema: AgentConfigSchema = {
  groups: [
    {
      id: 'model',
      title: 'Модель и провайдер',
      description:
        'Провайдер выбирается из настроенных подключений, модель — из каталога провайдера',
      fields: [
        {
          path: ['model_provider'],
          label: 'Провайдер',
          description:
            'Ключ раздела model_providers; нового провайдера можно добавить прямо здесь',
          type: 'provider',
          placeholder: 'polza',
        },
        {
          path: ['model'],
          label: 'Модель',
          description: 'Модель из списка выбранного провайдера',
          type: 'model',
          placeholder: 'deepseek/deepseek-v4.1-flash-1214',
        },
      ],
    },
    {
      id: 'general',
      title: 'Общие',
      description: 'Рассуждения и объём базовых инструкций Codex',
      fields: [
        {
          path: ['model_reasoning_effort'],
          label: 'Глубина рассуждений',
          description:
            'Объём reasoning-токенов; не отключает инструменты агента',
          type: 'select',
          options: reasoningOptions,
        },
        {
          path: ['model_reasoning_summary'],
          label: 'Сводка рассуждений',
          description: 'Как подробно Codex показывает сводку reasoning-токенов',
          type: 'select',
          options: reasoningSummaryOptions,
        },
        {
          path: ['instructions'],
          label: 'Базовые инструкции',
          description:
            'Базовые системные инструкции модели; пустая строка убирает встроенные инструкции Codex',
          type: 'textarea',
          placeholder: 'Ты — полезный ассистент…',
        },
        {
          path: ['developer_instructions'],
          label: 'Инструкции разработчика',
          description:
            'Дополнительные инструкции, которые Codex добавляет в роль developer',
          type: 'textarea',
          placeholder: 'Соблюдай правила проекта…',
        },
        {
          path: ['include_permissions_instructions'],
          label: 'Подробные инструкции о правах',
          description:
            'Оставляет развёрнутое описание прав; инструменты и разрешения не отключаются',
          type: 'boolean',
        },
        {
          path: ['project_doc_max_bytes'],
          label: 'Лимит AGENTS.md, байт',
          description:
            'Сколько байтов проектных инструкций добавлять в контекст; 0 отключает их',
          type: 'number',
        },
        {
          path: ['include_environment_context'],
          label: 'Контекст окружения',
          description: 'Добавлять в запрос сведения об окружении запуска',
          type: 'boolean',
        },
        {
          path: ['service_tier'],
          label: 'Уровень обслуживания',
          description:
            'Тарифный уровень запроса к провайдеру, если он поддерживается',
          type: 'text',
          placeholder: 'fast',
        },
      ],
    },
    {
      id: 'access',
      title: 'Доступы',
      description: 'Подтверждения, песочница и доверие каталогам проекта',
      fields: [
        {
          path: ['approval_policy'],
          label: 'Политика подтверждений',
          description: 'Когда Codex запрашивает подтверждение действий',
          type: 'select',
          options: approvalPolicyOptions,
        },
        {
          path: ['approvals_reviewer'],
          label: 'Проверяющий подтверждения',
          description:
            'Кто рассматривает запросы подтверждений действий агента',
          type: 'select',
          options: approvalsReviewerOptions,
        },
        {
          path: ['sandbox_mode'],
          label: 'Режим песочницы',
          description: 'Какие файлы и команды доступны агенту',
          type: 'select',
          options: sandboxModeOptions,
        },
        {
          path: ['sandbox_workspace_write', 'network_access'],
          label: 'Сеть в песочнице',
          description: 'Разрешить сетевые запросы в режиме workspace-write',
          type: 'boolean',
        },
        {
          path: ['sandbox_workspace_write', 'writable_roots'],
          label: 'Доступные для записи каталоги',
          description:
            'Дополнительные каталоги, в которые можно писать в режиме workspace-write',
          type: 'list',
          placeholder: '/абсолютный/путь',
        },
      ],
    },
    {
      id: 'tools',
      title: 'Инструменты и поиск',
      description: 'Веб-поиск, уточняющие вопросы и возможности Codex',
      fields: [
        {
          path: ['web_search'],
          label: 'Веб-поиск',
          description: 'Режим поиска в интернете',
          type: 'select',
          options: webSearchOptions,
        },
        {
          path: ['tools', 'experimental_request_user_input', 'enabled'],
          label: 'Уточняющие вопросы',
          description: 'Разрешить инструмент вопросов пользователю',
          type: 'boolean',
        },
        {
          path: ['features', 'shell_tool'],
          label: 'Командная оболочка',
          description: 'Доступ к инструментам запуска команд',
          type: 'boolean',
        },
        {
          path: ['features', 'goals'],
          label: 'Цели',
          description: 'Инструмент постановки и отслеживания целей',
          type: 'boolean',
        },
        {
          path: ['features', 'multi_agent'],
          label: 'Мультиагентность',
          description: 'Инструменты запуска и управления подагентами',
          type: 'boolean',
        },
        {
          path: ['features', 'view_image'],
          label: 'Просмотр изображений',
          description: 'Инструмент просмотра локальных изображений',
          type: 'boolean',
        },
        {
          path: ['features', 'sleep_tool'],
          label: 'Пауза',
          description: 'Инструмент ожидания между действиями',
          type: 'boolean',
        },
      ],
    },
    {
      id: 'skills',
      title: 'Скилы',
      description: 'Каталог скилов и его объём в контексте модели',
      fields: [
        {
          path: ['skills', 'include_instructions'],
          label: 'Каталог скилов в контексте',
          description:
            'Автоматически добавлять список доступных скилов в запрос',
          type: 'boolean',
        },
        {
          path: ['features', 'omit_skill_descriptions'],
          label: 'Без описаний скилов',
          description:
            'Оставлять в каталоге только имена и пути; полный SKILL.md читается по необходимости',
          type: 'boolean',
        },
        {
          path: ['skills', 'max_context_tokens'],
          label: 'Лимит каталога скилов, токенов',
          description: 'Ограничение объёма каталога скилов в контексте',
          type: 'number',
        },
      ],
    },
  ],
  collections: [
    {
      id: 'model_providers',
      title: 'Провайдеры моделей',
      description:
        'Подключения API моделей из раздела model_providers; Codex работает с ними напрямую',
      kind: 'map',
      path: ['model_providers'],
      key: {
        kind: 'entry',
        label: 'Идентификатор провайдера',
        placeholder: 'polza',
      },
      fields: [
        {
          path: ['name'],
          label: 'Название',
          description: 'Отображаемое имя подключения',
          type: 'text',
        },
        {
          path: ['base_url'],
          label: 'Базовый URL API',
          description: 'Адрес API провайдера',
          type: 'text',
          placeholder: 'https://polza.ai/api/v1/',
        },
        {
          path: ['env_key'],
          label: 'Переменная с ключом',
          description: 'Имя переменной окружения с API-ключом',
          type: 'text',
          placeholder: 'POLZA_API_KEY',
        },
        {
          path: ['wire_api'],
          label: 'Протокол API',
          description: 'Какой API использует провайдер',
          type: 'select',
          options: wireApiOptions,
        },
      ],
      presets: [
        {
          id: 'polza',
          title: 'Polza.ai',
          description:
            'Подключение Polza.ai с ключом из переменной POLZA_API_KEY',
          values: {
            name: 'Polza.ai',
            base_url: 'https://polza.ai/api/v1/',
            env_key: 'POLZA_API_KEY',
            wire_api: 'responses',
          },
        },
      ],
    },
    {
      id: 'projects',
      title: 'Проекты',
      description: 'Доверие каталогам проекта в разделе projects',
      kind: 'map',
      path: ['projects'],
      key: {
        kind: 'entry',
        label: 'Каталог проекта',
        placeholder: '/абсолютный/путь/к/проекту',
      },
      fields: [
        {
          path: ['trust_level'],
          label: 'Уровень доверия',
          description: 'Разрешить доверять проектной конфигурации',
          type: 'select',
          options: trustLevelOptions,
        },
      ],
    },
    {
      id: 'skills_config',
      title: 'Правила скилов',
      description:
        'Адресное включение и отключение скилов в разделе skills.config',
      kind: 'array',
      path: ['skills', 'config'],
      key: {
        kind: 'field',
        field: 'path',
        label: 'Путь к SKILL.md',
        placeholder: '/абсолютный/путь к SKILL.md',
      },
      fields: [
        {
          path: ['enabled'],
          label: 'Включён',
          description: 'Скил доступен агенту',
          type: 'boolean',
        },
        {
          path: ['name'],
          label: 'Имя скила',
          description: 'Необязательное имя вместо полного пути',
          type: 'text',
        },
      ],
    },
  ],
}

/** Описание настроек, которые агент может переопределить в запросе к Codex. */
export const agentSettingsSchema: AgentConfigSchema = {
  groups: agentConfigSchema.groups,
  collections: [],
}

/** Шаблон config.toml для нового агента с пояснениями к настройкам. */
export const defaultAgentConfigText = `# Рабочая конфигурация Codex с провайдером Polza.ai.
# Ключ берётся из переменной окружения POLZA_API_KEY.

model = "deepseek/deepseek-v4.1-flash-1214"
model_provider = "polza"

# Глубина рассуждений: low, medium, high или xhigh.
model_reasoning_effort = "medium"

# Хранить учётные данные в файле профиля Codex.
cli_auth_credentials_store = "file"

# Разрешаем выполнение команд без подтверждений и без песочницы.
approval_policy = "never"
sandbox_mode = "danger-full-access"

# Не добавлять встроенные базовые инструкции в контекст.
instructions = ""

# Компактное описание прав вместо подробного; инструменты не отключаются.
include_permissions_instructions = false

# Не загружать проектные AGENTS.md; глобальные $CODEX_HOME/AGENTS.md остаются.
project_doc_max_bytes = 0

# Живой веб-поиск.
web_search = "live"

[sandbox_workspace_write]
# Сеть доступна и в режиме песочницы workspace-write.
network_access = true

[skills]
# Автоматически добавлять каталог скилов в контекст модели.
include_instructions = true

[features]
# Показывать в каталоге скилов описания, а не только имена и пути.
omit_skill_descriptions = false

[tools.experimental_request_user_input]
# Разрешить агенту задавать уточняющие вопросы.
enabled = true

[model_providers.polza]
name = "Polza.ai"
base_url = "https://polza.ai/api/v1/"
env_key = "POLZA_API_KEY"
wire_api = "responses"
`
