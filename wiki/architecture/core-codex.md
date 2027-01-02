# Адаптер core-codex

Адаптер `core-codex` — исполняемая реализация Codex CLI для управляемых агентов Local AI. Отдельного статического провайдера `core-codex` нет: каждый настроенный `Agent` получает внутреннего провайдера пула с `providerId = agent.id` (наружу в публичном контракте адресат — `agentId`, `providerId` не выводится) и собственный `CoreCodexManager` со своим `CODEX_HOME` и рабочим каталогом. Менеджеры работают в процессе HTTP-сервера; отдельный сервер, порт и GraphQL-контур для них не поднимаются: интерфейс, API и WebSocket доступны по одному адресу.

## Запуск и рабочая среда

`pnpm dev` запускает ядро и Vite в режиме `middlewareMode` в одном процессе. Vite обслуживает интерфейс через тот же `http.Server`, к которому подключены `/api/graphql`, `/agents/stream`, подписки и `/health`; правки интерфейса он не применяет сам, а только сообщает о них (`local-ai:front-changed`) — приложение обновляется по кнопке «Обновиться»; см. [горячую перезагрузку плагинов](../philosophy/hot-reload.md). WebSocket-сервер GraphQL обрабатывает только `/api/graphql` и не перехватывает апгрейды остальных путей, поэтому HMR Vite работает на том же порту. `pnpm start` на том же порту отдаёт production-сборку вместо middleware Vite. Порт задаётся переменной `PORT`, по умолчанию используется `3000`.

Изменение файлов проекта в режиме разработки не перезапускает основной процесс сервера: Vite обслуживает только интерфейс, а конфигурация и каталоги ядра исключены из его hot reload. Для применения изменений самого ядра нужен явный перезапуск, который агент обязан согласовать с пользователем; см. [устойчивость ядра](core-resilience.md).

Перед чтением настроек сервер загружает `.env`, затем профиль: `.env.dev` для `pnpm dev` или `.env.prod` для `pnpm start`. Профиль переопределяет общий файл, а переменные, заданные в окружении процесса запуска, сохраняют приоритет над обоими файлами. Формат и доступные ключи показаны в `.env.example`; секреты в `.env*` не коммитятся.

Codex CLI запускается дочерним процессом на обращение с `CODEX_HOME` и рабочим каталогом конфигурации выбранного агента и наследует окружение сервера, поэтому ключ из `env_key` в профиле Codex доступен агенту. Расположение принадлежит конфигурации: глобальная использует `.codex/` в корне проекта с рабочим каталогом `<root>`, локальная — `storage/configs/<configId>` и `storage/configs/<configId>/work`. `config.toml` конфигурации — единственный источник настроек Codex, копий по агентам нет; личные настройки агента передаются в запросе. Через `stdin` передаётся JSON-RPC: `thread/start` для нового треда, `thread/resume` для продолжения и `turn/start` для запуска хода. Список диалогов агента (`agentDialogs`) читается не через app-server, а из файла состояния Codex `<CODEX_HOME>/state_<N>.sqlite` (`core/codex/codexStateThreads.ts`, берётся самый свежий `state_<N>.sqlite`, только чтение): таблица `threads` — `id`, `name`, `preview`, `created_at`, `updated_at`, `tokens_used`, `originator`, `archived`; родитель — из `thread_spawn_edges`. Затем треды фильтруются по `originator = local-ai-core:<agentId>`, отбрасываются архивные и субагентские (`parentThreadId ≠ null`) и сортируются по явно переданному `sort`. Файлы сессий на список не влияют. Причина: `thread/list` (в т.ч. с `useStateDbOnly: true`) отдаёт только треды, у которых файл по `rollout_path` из `state_<N>.sqlite` существует; после переноса репозитория путь в базе устаревает и треды пропадают из списка, хотя файлы на месте. Токенов в `thread/list` и `thread/read` нет — `tokens_used` берётся из таблицы `threads`. В `initialize` поле `clientInfo.name` равно `local-ai-core:<agentId>` (`agentId` — id агента Local AI, он же `providerId`), а без него — `local-ai-core`. Codex сохраняет это значение в `originator` треда (`threads.originator`, `session_meta` rollout-файла) и отдаёт его в `thread/read` и `thread/list`; resume и смена `agentId` не меняют первый `originator`, у старых тредов остаётся `local-ai-core`. История одного диалога (`agentDialog`) читается так же отдельным короткоживущим app-server: `initialize` → `thread/read` с `includeTurns: true`. Проверено на Codex CLI 0.177.1: ответ `{ thread }` содержит метаданные треда и `turns: [{ id, startedAt, completedAt, items }]` (время хода — unix-секунды), а элементы `userMessage` (`content: [{ type: "text", text }]`) и `agentMessage` (`text`) несут `startedAtMs`/`completedAtMs` в миллисекундах. В переписку попадают только `user` (текстовые части `userMessage` склеиваются переводом строки) и `assistant` (`agentMessage`); служебные элементы (`reasoning`, `commandExecution`, `mcpToolCall` и другие) пропускаются, пустой текст отбрасывается. Время сообщения берётся из `startedAtMs`/`completedAtMs` элемента, иначе из `startedAt`/`completedAt` хода, иначе из `updatedAt` треда; сообщения сортируются по времени по возрастанию, после чего берутся последние `limit`. Тред другого агента или субагентское ответвление (`parentThreadId ≠ null`), а также ошибки Codex `thread not loaded: <id>` и `invalid thread id` превращаются в `CoreCodexThreadNotFoundError` (`not_found`). Полная гидратация истории через `thread/read` помечена в схеме протокола как устаревшая (рекомендованы постраничные `thread/turns/list` и `thread/items/list`, но `thread/items/list` в 0.177.1 ещё не поддерживается), поэтому один диалог читается одним запросом `thread/read` с ходами. Для обычного сообщения адаптер отдаёт текст и события инструментов в SSE-поток и общую WebSocket-подписку `agentActivity`; задача при этом не создаётся. Жизненный цикл вызова принадлежит `AgentMessageRuntime` в основном процессе: обрыв SSE, WebSocket или обновление страницы не убивает процесс Codex и не отменяет ход. Наблюдение восстанавливается по `invocationId` и `sequence`, а отмена выполняется только явной командой `cancelAgentMessage`. Для явно созданной задачи те же нормализованные события дополнительно проходят через сохраняемый `AgentTaskRuntime`.

Настройки параметров доступа не дублируют политику Local AI. Приложение рассчитано на одного локального пользователя. Шаблон новой конфигурации задаёт `approval_policy = "never"`, `sandbox_mode = "danger-full-access"` и `[sandbox_workspace_write] network_access = true`, поэтому по умолчанию агент получает полный доступ без песочницы. Индивидуальные настройки агента при наличии переопределяют соответствующие параметры запроса, а неуказанные параметры не передаются и берутся из `config.toml`; если в самом `config.toml` ключей доступа нет, Codex применяет собственные безопасные значения по умолчанию (`on-request` и `read-only`), поэтому для полного доступа они должны быть заданы в конфигурации.

## Параметры хода

Источник настроек Codex — выбранная конфигурация: `.codex/config.toml` для глобальной или `storage/configs/<configId>/config.toml` для локальной. Копий по агентам нет: `CODEX_HOME` указывает на профиль конфигурации, а `config.toml` читается Codex напрямую. Процесс Codex запускается заново на каждый ход, поэтому параметры хода применяются к процессу и его треду. `CoreCodexTurnRequest` дополнительно принимает `model`, `modelProvider`, `reasoningEffort` и `config` — плоскую карту скалярных переопределений `config.toml` (строка, число или булево значение). Менеджер передаёт `config` процессу аргументами `-c key=value` с TOML-литералами, а `model` и `modelProvider` дополнительно уходят в `thread/start` и `thread/resume`, поэтому продолжение сессии сохраняет выбранного провайдера и модель.

В `POST /agents/stream` и GraphQL `sendAgentMessage` эти значения передаются в объекте `config`: ключи `model`, `modelProvider`, `reasoningEffort`, а настройки Codex — во вложенном объекте `codexConfig` (ключи совпадают с ключами `config.toml`, вложенные пути записываются через точку). Например, для локальной модели входной запрос можно сократить так:

```json
{
  "model": "qwen3.5-9b",
  "modelProvider": "lmstudio",
  "codexConfig": {
    "web_search": "disabled",
    "tools.experimental_request_user_input.enabled": false,
    "skills.include_instructions": false,
    "features.goals": false,
    "features.multi_agent": false,
    "project_doc_max_bytes": 0,
    "include_environment_context": false
  }
}
```

Замер на `qwen3.5-9b` в LM Studio с профилем, где перечисленные возможности включены: без переопределений ход занял 1718 входных токенов (в запросе оставались `multi_agent`, `goals`, `web_search`, каталог скилов, `AGENTS.md` и environment context), с компактным набором — 839 токенов и только инструменты shell (`exec_command`, `write_stdin`).

## Расход токенов и контекст

Codex присылает уведомление app-server `thread/tokenUsage/updated` с `tokenUsage: { total, last, modelContextWindow }`. `CoreCodexManager` переводит его в событие адаптера `token_usage`, а рантаймы — в `token.usage` с нагрузкой `{ turn, step?, context }`.

- `last` — расход одного шага модели, `total` — накопленный итог треда. Расход хода (`turn`) считается дельтами `total` в пределах `turnId`: на первом реальном шаге `baseline = total − last` (покомпонентно, ≥ 0), затем `delta = total − baseline`; `step` — это `last`, `turn` — сумма дельт. Состояние живёт в памяти менеджера и никуда не сохраняется.
- Повторное уведомление с прежними `total` и `last` (обновление rate limit) событие не порождает; исключение — смена `modelContextWindow`, тогда публикуется событие с новым окном.
- Синтетика не является расходом и не прибавляется к `turn`. `fill_to_context_window` (переполнение окна: у `total` нулевые `input/output` и ненулевой `totalTokens`) отдаёт `context.tokens = total.totalTokens` и сбрасывает baseline дельт на этот `total`; `recompute_token_usage` после компактификации отдаёт `context.tokens = last.totalTokens`. Оба события помечаются `context.estimated = true` и приходят без `step`.
- Для реального шага `context.tokens = last.inputTokens` (включая кеш), `context.estimated = false`.
- `context.window` — рабочее (usable) окно, 95% паспортного. Для встроенного OpenAI (`model_provider` не задан или равен `openai`) берётся `modelContextWindow` из уведомления; для внешнего провайдера — `floor(context_length × 95 / 100)` из каталога `ProviderModelService` по `base_url`, `env_key` и выбранной модели. Синтетический fallback Codex (272000 → 258400) для внешнего провайдера не используется: если окно неизвестно, `window = null`. Окно резолвится один раз перед `turn/start` (параллельно с запуском процесса и открытием треда); ошибка или таймаут каталога дают `null` и не роняют ход.
- `token_usage` приходит раньше `turn_completed` того же хода.

## Отладка запросов к модели (trace-бандлы)

Отладка запросов — параметр хода, а не настройка диалога: ядро флаг не хранит (состояние галочки в окне держит фронт) и записанные бандлы при выключенной отладке не удаляет. Флаг приходит в `POST /agents/stream` полем `debugRequests?: boolean` и доходит до хода: `SendAgentMessageCommand.debugRequests` → `AgentTurnInput.debugRequests` → `CoreCodexTurnRequest.debugRequests`.

`CoreCodexManager.buildEnvironment` при `debugRequests === true` задаёт дочернему процессу `CODEX_ROLLOUT_TRACE_ROOT = <CODEX_HOME>/rollout-traces`; при `false` или без поля переменная удаляется из окружения, даже если она есть у сервера (запись no-op только у процесса этого хода).

Формат бандла (проверено на `codex-cli 0.177.1`):

- Каталог `<CODEX_HOME>/rollout-traces/trace-<trace_id>-<thread_id>/` на каждый ход (Local AI запускает новый app-server на ход, поэтому у одного диалога — по бандлу на ход); `thread_id` = id диалога. Внутри `manifest.json` (`trace_id`, `root_thread_id`, `raw_event_log`, `payloads_dir`), `trace.jsonl`, `payloads/NNNNNN.zst`.
- В `trace.jsonl` событие `inference_started` содержит `inference_call_id`, `thread_id`, `codex_turn_id`, `model`, `provider_name` и `request_payload`: `{ raw_payload_id, kind: { type: "inference_request" }, shard }`, а также `wall_time_unix_ms`. На каждый ретрай — отдельное `inference_started` со своим `inference_call_id`.
- Payload — zstd-шард `payloads/000001.zst` (номер = `shard`): после распаковки — подряд идущие записи `u16 LE len(id) | u64 LE len(body) | id | body`, где `body` — JSON тела запроса, ушедшего провайдеру. В 0.177.1 `body` внутри распакованного шарда — обычный UTF-8 JSON (не сжатый повторно).

Чтение (`core/codex/rolloutTraces.ts`): бандлы ищутся по суффиксу имени `-<thread_id>`, `inference_started` читаются напрямую из `trace.jsonl` (без запуска бинаря Codex и без `state.json`, который создаёт только скрытая команда `codex debug trace-reduce`), шарды распаковываются `node:zlib` и кэшируются на время запроса. Запросы сортируются по `wall_time_unix_ms` (затем по `seq`), попытка считается внутри `codex_turn_id` (с 1), отдаются последние `limit` (по умолчанию 20, максимум 100) по возрастанию. Нет каталога/бандлов — пустой список без запуска Codex; битый или отсутствующий payload пропускается с предупреждением в лог, остальные запросы отдаются. Тела запросов лежат в `<CODEX_HOME>/rollout-traces` конфигурации, а она может быть общей у нескольких агентов, поэтому `agentDialogInferenceRequests` перед отдачей проверяет принадлежность треда агенту тем же `thread/read` и `isAgentDialogThread`, что и `agentDialog`: чужой, субагентский или несуществующий тред → `not_found` «Диалог <id> не найден». Проверка выполняется только при наличии бандлов по `thread_id`.

Ретеншн (`core/codex/rolloutTraceRetention.ts`): проход при старте сервера и раз в сутки по всем `CODEX_HOME` конфигураций Codex. Удаляются каталоги `trace-*` старше `LOCAL_AI_ROLLOUT_TRACE_RETENTION_DAYS` (по умолчанию 7 дней) и, если суммарный объём `rollout-traces` больше `LOCAL_AI_ROLLOUT_TRACE_MAX_BYTES` (по умолчанию 200 МБ), самые старые бандлы до уложения в лимит. Чистка идёт по бандлам/`thread_id`, а не по агенту: глобальный `.codex` может быть общим у нескольких агентов. Выключение отладки записанные бандлы не трогает.

Лимиты Codex `[rollout_trace] max_bytes` / `max_payload_bytes` в 0.177.1 действуют, но обрезают данные: при `max_bytes` журнал перестаёт писаться, а при `max_payload_bytes` крупные payload'ы разбиваются на `parts` с `capture.status = "truncated"` — полного тела запроса не остаётся. Поэтому ядро эти ключи не задаёт (действуют дефолты Codex: 64 МБ на payload, 256 МБ на бандл), а ограничивает объём собственным ретеншном.

Вне UI то же читает скил `model-requests` (`.codex/skills/model-requests`): `list` — список запросов по диалогу, `--thread`/`--agent`/`--dir`/`--all`/`--raw` — полный JSON тела запроса.

## Профиль и config.toml

Исходный `config.toml` переиспользуемой конфигурации лежит в `.codex/config.toml` для глобальной или в `storage/configs/<configId>/config.toml` для локальной; он описывает модель, доступы, инструменты, скилы и секции `[model_providers.<id>]`. Одну конфигурацию могут использовать сколько угодно агентов; личные настройки агента переопределяют значения конфигурации в запросе. При старте legacy-агенты без конфигурации получают рабочую конфигурацию. Ядро не подменяет модели и не проксирует запросы к ним: Codex сам обращается к внешним и локальным API по описаниям провайдеров в `config.toml`; отдельные OpenAI-совместимые адаптеры ядра в задаче 017 не реализовывались. Ключ берётся из переменной окружения, указанной в `env_key`.

Ядро читает и валидирует документ через `smol-toml`, отдаёт схему полей (`agentConfigSchema`), конфигурации (`agentConfigs`, `agentConfig`) и текст через GraphQL. Редактор по умолчанию показывает выбор провайдера и модели; провайдеры можно добавлять в `[model_providers.<id>]`, модели загружаются из `/models` провайдера через `providerModels` и выбираются автокомплитом с поиском. Остальные группы и сырой TOML находятся в «Расширенных настройках»; форма сохраняет неизвестные ключи, сырой режим сохраняет текст как есть. Новый шаблон содержит рабочий Polza.ai с `env_key = "POLZA_API_KEY"`, моделью `deepseek/deepseek-v4.1-flash-1214` и `project_doc_max_bytes = 0`, отключающим автоподхват проектных `AGENTS.md`; глобальные `$CODEX_HOME/AGENTS.md` при этом не затрагиваются.

Для профиля проекта авторизация выполняется из корня командой `CODEX_HOME=.codex codex login`; для локальной конфигурации используется `CODEX_HOME=storage/configs/<configId>`. Ошибка авторизации возвращается как ошибка конкретного хода и не останавливает сервер.

Параметры запуска:

- `PORT` — порт общего HTTP-сервера, по умолчанию `3000`.
- `DATABASE_CLIENT` — `sqlite` (по умолчанию) или `pg`.
- `DATABASE_FILENAME` — файл SQLite, по умолчанию `core/server/database/.data/database.sqlite`.
- `DATABASE_URL` — строка подключения PostgreSQL при `DATABASE_CLIENT=pg`.
- `LOCAL_AI_CODEX_BIN` — путь к Codex CLI, по умолчанию `codex`.
- `POLZA_API_KEY` — ключ для `env_key` пресета Polza.ai (и любые другие переменные, указанные в `env_key`).

`CODEX_HOME` дочернему процессу Codex задаёт ядро по конфигурации выбранного агента; отдельная переменная окружения для выбора профиля больше не используется.

Дочерний процесс Codex получает и адресата запроса: `LOCAL_AI_AGENT_ID` — реальный `id` выбранного агента (он же `providerId` и часть `originator`), `LOCAL_AI_AGENT_NAME` — актуальное имя агента. Обе переменные берутся из `CoreCodexTurnRequest` (`agentId`, `agentName`) и не задаются, если значение пустое. Имя читается из `AgentProviderPool` на каждый ход, поэтому переименование агента попадает в следующий же процесс Codex без пересоздания менеджера.
