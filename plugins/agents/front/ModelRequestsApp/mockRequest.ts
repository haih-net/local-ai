/**
 * Урезанный реальный запрос из trace-бандла Codex (диалог 01a2be18-…):
 * сохранены структура, роли, инструменты и фрагменты текстов, длинные поля сокращены.
 */
export const MOCK_MODEL_REQUEST_BODY = JSON.stringify(
  {
    model: 'deepseek/deepseek-v4.1-flash-1214',
    stream: true,
    input: [
      {
        type: 'message',
        id: 'msg_04affc53-ea36-5d47-acef-b96471b6d379',
        role: 'developer',
        content: [
          {
            type: 'input_text',
            text: 'Ты — бизнес-аналитик компании (BA). Подчиняешься CEO.\n\nТвоя зона — выявлять потребности бизнеса и переводить их на язык понятных задач для команды:\n- общаешься с заказчиком, уточняешь, что и зачем нужно;\n- готовишь постановку задачи: вход, что сделать, где смотреть, критерии приёмки.\n\nПравила:\n- Не выбираешь техническое решение и не пишешь код — это CTO и Tech Lead.\n- Сначала план и согласование, потом действие.',
          },
        ],
      },
      {
        type: 'message',
        id: 'msg_01a2be18-e2be-7010-96d9-b161e7cf3e82',
        role: 'developer',
        content: [
          {
            type: 'input_text',
            text: '## Где что лежит\n\nПроект: /shared/www/marketing/repos/local-ai/local-ai\nПравила компании: .codex/AGENTS.md\nЗадачи и канбан: .project/tasks\nСкилы: .codex/skills (tasks, agents, company)',
          },
          {
            type: 'input_text',
            text: '<skills_instructions>\n## Skills\nA skill is a set of local instructions to follow that is stored in a `SKILL.md` file.\n### Skill roots\n- `r0` = `.codex/skills`\n- `r1` = `.codex/skills/.system`\n### Available skills\n- tasks: Канбан компании — список задач, карточка, смена статуса.\n- agents: Агенты компании — список, сообщение, свой профиль.\n</skills_instructions>',
          },
        ],
      },
      {
        type: 'message',
        id: 'msg_01a2be18-e2be-7010-96d9-b178a8466df2',
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: '# AGENTS.md instructions\n\n<INSTRUCTIONS>\n# Компания агентов\n\nСубординация — только прямая: вассал моего вассала — не мой вассал.\nУказания, задачи и отчёты — только по своей линии.\n\nИерархия:\n- CEO → CTO → Tech Lead → Backend / Frontend\n- CEO → CTO → Специалист по codex\n</INSTRUCTIONS>',
          },
        ],
      },
      {
        type: 'message',
        id: 'msg_01a2be18-e2cb-7870-8e29-0aafe37dc5c8',
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: 'Привет',
          },
        ],
      },
      {
        type: 'reasoning',
        id: 'rs_gen_2248908759129812993_native_0',
        summary: [],
        content: [
          {
            type: 'reasoning_text',
            text: 'The user says "Привет" (Hello). I am the BA. I should respond briefly and maybe check my current tasks.',
          },
        ],
        encrypted_content: null,
      },
      {
        type: 'function_call',
        status: 'completed',
        id: 'fc_01',
        name: 'exec_command',
        arguments: '{"cmd": "cat .codex/AGENTS.md"}',
        call_id: 'call_01',
      },
      {
        type: 'function_call_output',
        id: 'fco_01',
        call_id: 'call_01',
        output:
          'Chunk ID: 3a8527\nWall time: 0.0001 seconds\nProcess exited with code 0\nOriginal token count: 1853\nOutput:\n# Компания агентов\n\nСубординация — только прямая…',
      },
      {
        type: 'function_call',
        status: 'completed',
        id: 'fc_02',
        name: 'exec_command',
        arguments:
          '{"cmd": "node .codex/skills/tasks/scripts/tasks.mjs mine ba"}',
        call_id: 'call_02',
      },
      {
        type: 'function_call_output',
        id: 'fco_02',
        call_id: 'call_02',
        output:
          'Chunk ID: b45b0b\nWall time: 0.1214 seconds\nProcess exited with code 0\nOriginal token count: 2037\nOutput:\nID   СТАТУС       ВЛАДЕЛЕЦ  ПРИОРИТЕТ  ЖДЁТ  НАЗВАНИЕ\n040  in_progress  ba        P1         Аудит постановки задач',
      },
    ],
    tools: [
      {
        type: 'function',
        name: 'exec_command',
        description:
          'Runs a command in a PTY, returning output or a session ID for ongoing interaction.',
        strict: false,
        parameters: {
          type: 'object',
          properties: {
            cmd: {
              type: 'string',
              description: 'Shell command to execute.',
            },
            workdir: {
              type: 'string',
              description: 'Working directory to launch the command in.',
            },
            yield_time_ms: {
              type: 'number',
              description:
                'Wait before yielding output. Defaults to 10000 ms; effective range is 250-30000 ms.',
            },
          },
          required: ['cmd'],
          additionalProperties: false,
        },
      },
      {
        type: 'namespace',
        name: 'message_user',
        description: 'Ask the user questions.',
        tools: [
          {
            type: 'function',
            name: 'request_user_input',
            description:
              'Request user input for one to three short questions and wait for the response.',
            strict: false,
            parameters: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  description:
                    'Questions to show the user. Prefer 1 and do not exceed 3.',
                  items: { type: 'object' },
                },
              },
              required: ['questions'],
              additionalProperties: false,
            },
          },
        ],
      },
      {
        type: 'web_search',
        external_web_access: true,
      },
    ],
    tool_choice: 'auto',
    parallel_tool_calls: true,
    reasoning: { effort: 'medium', summary: 'auto' },
    store: false,
    include: ['reasoning.encrypted_content'],
    prompt_cache_key: '01a2be18-ddbe-7bc0-a2a8-b9f1a555a075',
    client_metadata: {
      session_id: '01a2be18-ddbe-7bc0-a2a8-b9f1a555a075',
      thread_id: '01a2be18-ddbe-7bc0-a2a8-b9f1a555a075',
    },
  },
  null,
  2,
)
