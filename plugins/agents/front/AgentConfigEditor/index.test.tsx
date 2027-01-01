import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { useMemo } from 'react'
import { FormProvider } from 'react-hook-form'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AgentConfigDocument, AgentConfigSchema } from '../api/contracts'
import { fetchProviderModels } from '../api/models'
import { AgentConfigFormContext } from '../AgentConfigForm/context'
import { useAgentConfigForm } from '../AgentConfigForm/hooks/useAgentConfigForm'
import { AgentConfigEditor } from '.'
import type { AgentConfigEditorValue } from './interfaces'

vi.mock('../api/models', () => ({
  fetchProviderModels: vi.fn(),
}))

const mockedFetchProviderModels = vi.mocked(fetchProviderModels)

/**
 * Дожидается, пока форма отдаст значение редактора, удовлетворяющее проверке.
 * Значение собирается с задержкой после последнего изменения полей.
 */
const waitForEditorValue = async (
  onChange: ReturnType<typeof vi.fn>,
  check: (value: AgentConfigEditorValue) => void,
): Promise<void> => {
  await waitFor(() => {
    const value = onChange.mock.calls.at(-1)?.[0] as
      AgentConfigEditorValue | undefined

    expect(value).toBeDefined()
    check(value as AgentConfigEditorValue)
  })
}

const schema: AgentConfigSchema = {
  groups: [
    {
      id: 'model',
      title: 'Модель и провайдер',
      description: 'Провайдер и модель',
      fields: [
        {
          path: ['model_provider'],
          label: 'Провайдер',
          description: 'Провайдер из model_providers',
          type: 'provider',
        },
        {
          path: ['model'],
          label: 'Модель',
          description: 'Модель из каталога провайдера',
          type: 'model',
        },
      ],
    },
    {
      id: 'general',
      title: 'Общие',
      description: 'Основные параметры',
      fields: [
        {
          path: ['parallel_tasks'],
          label: 'Параллельные задачи',
          description: 'Число одновременно выполняемых задач',
          type: 'number',
        },
        {
          path: ['web_search'],
          label: 'Веб-поиск',
          description: 'Поиск в интернете',
          type: 'select',
          options: [
            { value: 'live', label: 'Живой поиск' },
            { value: 'disabled', label: 'Отключён' },
          ],
        },
        {
          path: ['approval_policy'],
          label: 'Политика подтверждений',
          description: 'Когда спрашивать пользователя',
          type: 'select',
          options: [
            { value: 'never', label: 'Никогда' },
            { value: 'on-request', label: 'По запросу' },
          ],
        },
        {
          path: ['sandbox_workspace_write', 'writable_roots'],
          label: 'Доступные для записи каталоги',
          description: 'Дополнительные каталоги',
          type: 'list',
        },
      ],
    },
  ],
  collections: [
    {
      id: 'model_providers',
      title: 'Провайдеры моделей',
      description: 'Подключения API моделей',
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
          description: 'Отображаемое имя',
          type: 'text',
        },
      ],
      presets: [
        {
          id: 'polza',
          title: 'Polza.ai',
          description: 'Пресет Polza',
          values: { name: 'Polza.ai' },
        },
      ],
    },
    {
      id: 'skills_config',
      title: 'Правила скилов',
      description: 'Настройки отдельных скилов',
      kind: 'array',
      path: ['skills', 'config'],
      key: {
        kind: 'field',
        field: 'path',
        label: 'Путь к SKILL.md',
        placeholder: '/путь/к/SKILL.md',
      },
      fields: [
        {
          path: ['enabled'],
          label: 'Включён',
          description: 'Скил доступен',
          type: 'boolean',
        },
      ],
    },
  ],
}

const polzaProvider = {
  name: 'Polza.ai',
  base_url: 'https://polza.ai/api/v1/',
  env_key: 'POLZA_API_KEY',
}

interface HarnessProps {
  readonly initial: AgentConfigEditorValue
  readonly onChange?: (value: AgentConfigEditorValue) => void
  readonly issues?: readonly string[]
  readonly defaults?: AgentConfigDocument
  readonly defaultsLabel?: string
  readonly allowProviderCreate?: boolean
  readonly basicGroupIds?: readonly string[]
}

/** Держит форму редактора на react-hook-form, как это делает AgentConfigForm. */
const Harness: React.FC<HarnessProps> = ({
  initial,
  onChange,
  issues,
  defaults,
  defaultsLabel,
  allowProviderCreate,
  basicGroupIds,
}) => {
  const { form, readValue, replaceValue, readBaseDocument } =
    useAgentConfigForm({
      schema,
      value: initial,
      ...(onChange === undefined ? {} : { onChange }),
    })

  const contextValue = useMemo(
    () => ({ readValue, replaceValue, readBaseDocument }),
    [readBaseDocument, readValue, replaceValue],
  )

  return (
    <FormProvider {...form}>
      <AgentConfigFormContext.Provider value={contextValue}>
        <AgentConfigEditor
          allowProviderCreate={allowProviderCreate}
          basicGroupIds={basicGroupIds}
          defaults={defaults}
          defaultsLabel={defaultsLabel}
          issues={issues}
          schema={schema}
        />
      </AgentConfigFormContext.Provider>
    </FormProvider>
  )
}

/** Создаёт значение редактора в режиме формы. */
const formValue = (
  config: AgentConfigEditorValue['config'],
): AgentConfigEditorValue => ({
  mode: 'form',
  config,
  configText: 'model = "gpt-5"\n',
})

describe('AgentConfigEditor', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedFetchProviderModels.mockResolvedValue({
      models: [
        { id: 'gpt-5', name: 'GPT-5', contextLength: 128000 },
        { id: 'gpt-5.1', name: 'GPT-5.1', contextLength: 200000 },
      ],
      error: undefined,
    })
  })

  it('по умолчанию показывает только провайдера и модель, скрывая расширенные настройки', async () => {
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({
          model_provider: 'polza',
          model: 'gpt-5',
          model_providers: { polza: polzaProvider },
        })}
      />,
    )

    expect(screen.getByLabelText('Провайдер')).toHaveValue('polza')
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Модель' })).toHaveValue(
        'GPT-5',
      )
    })
    expect(screen.queryByText('Общие')).not.toBeInTheDocument()
    expect(screen.queryByText('Провайдеры моделей')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Расширенные настройки' }),
    )

    expect(screen.getByText('Общие')).toBeInTheDocument()
    expect(screen.getByText('Провайдеры моделей')).toBeInTheDocument()
    expect(screen.getByText('Правила скилов')).toBeInTheDocument()
  })

  it('выбирает модель из каталога провайдера с поиском', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({
          model_provider: 'polza',
          model: 'gpt-5',
          model_providers: { polza: polzaProvider },
        })}
        onChange={onChange}
      />,
    )

    const modelInput = screen.getByRole('combobox', { name: 'Модель' })
    await user.clear(modelInput)
    await user.type(modelInput, '5.1')

    expect(
      await screen.findByRole('option', { name: /GPT-5\.1/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('option', { name: /GPT-5 ·/ }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: /GPT-5\.1/ }))

    await waitForEditorValue(onChange, (value) => {
      expect(value.config).toMatchObject({ model: 'gpt-5.1' })
    })
  })

  it('меняет расширенные значения и сохраняет неизвестные ключи', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({
          model_provider: 'polza',
          model: 'gpt-5',
          model_providers: { polza: polzaProvider },
          unknown_key: 'keep-me',
          sandbox_workspace_write: { writable_roots: ['/tmp'] },
        })}
        onChange={onChange}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Расширенные настройки' }),
    )
    await user.type(screen.getByLabelText('Параллельные задачи'), '4')
    await user.selectOptions(screen.getByLabelText('Веб-поиск'), 'live')
    await user.selectOptions(
      screen.getByLabelText('Политика подтверждений'),
      'on-request',
    )

    const listInput = screen.getByLabelText('Доступные для записи каталоги')
    fireEvent.change(listInput, { target: { value: '/tmp\n/var/tmp' } })

    await waitForEditorValue(onChange, (lastValue) => {
      expect(lastValue.mode).toBe('form')
      expect(lastValue.config).toMatchObject({
        model_provider: 'polza',
        model: 'gpt-5',
        parallel_tasks: 4,
        web_search: 'live',
        approval_policy: 'on-request',
        unknown_key: 'keep-me',
        sandbox_workspace_write: { writable_roots: ['/tmp', '/var/tmp'] },
      })
    })
  })

  it('сериализует форму в сырой TOML и сохраняет введённый текст без изменений', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({ model: 'gpt-5', unknown_key: 'keep-me' })}
        onChange={onChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Сырой TOML' }))

    const rawTextarea = screen.getByLabelText('Сырой TOML')
    expect(rawTextarea).toHaveValue(
      'model = "gpt-5"\nunknown_key = "keep-me"\n',
    )

    await user.clear(rawTextarea)
    await user.type(rawTextarea, '# комментарий{enter}model = "local-model"')
    expect(rawTextarea).toHaveValue('# комментарий\nmodel = "local-model"')
    await waitForEditorValue(onChange, (value) => {
      expect(value).toMatchObject({
        mode: 'raw',
        configText: '# комментарий\nmodel = "local-model"',
      })
    })
  })

  it('возвращает форму из сырого TOML и показывает ошибку синтаксиса', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={{
          mode: 'raw',
          config: {},
          configText: `model = "gpt-5"\nmodel_provider = "polza"\n\n[model_providers.polza]\nbase_url = "https://polza.ai/api/v1/"\n`,
        }}
        onChange={onChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Форма' }))
    expect(screen.getByRole('combobox', { name: 'Модель' })).toHaveValue(
      'GPT-5',
    )
    await waitForEditorValue(onChange, (value) => {
      expect(value).toMatchObject({
        mode: 'form',
        config: expect.objectContaining({ model: 'gpt-5' }),
      })
    })

    await user.click(screen.getByRole('button', { name: 'Сырой TOML' }))
    const rawTextarea = screen.getByLabelText('Сырой TOML')
    fireEvent.change(rawTextarea, { target: { value: 'model = [' } })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Некорректный TOML',
    )

    await user.click(screen.getByRole('button', { name: 'Форма' }))
    expect(screen.getByLabelText('Сырой TOML')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Некорректный TOML')
  })

  it('добавляет нового провайдера из поля выбора и выбирает его', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({ model: 'старая-модель' })}
        onChange={onChange}
      />,
    )

    await user.selectOptions(screen.getByLabelText('Провайдер'), '__new__')

    expect(
      screen.getByRole('group', { name: 'Новый провайдер' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Идентификатор')).toHaveValue('polza')
    expect(screen.getByLabelText('Название')).toHaveValue('Polza.ai')
    expect(screen.getByLabelText('Базовый URL API')).toHaveValue(
      'https://polza.ai/api/v1/',
    )

    await user.click(
      screen.getByRole('button', { name: 'Добавить провайдера' }),
    )

    expect(screen.getByLabelText('Провайдер')).toHaveValue('polza')
    await waitForEditorValue(onChange, (value) => {
      expect(value.config).toMatchObject({
        model_provider: 'polza',
        model_providers: {
          polza: {
            name: 'Polza.ai',
            base_url: 'https://polza.ai/api/v1/',
            env_key: 'POLZA_API_KEY',
            wire_api: 'responses',
          },
        },
      })
      expect(value.config.model).toBeUndefined()
    })
  })

  it('выбирает существующего провайдера и сбрасывает модель', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <Harness
        initial={formValue({
          model_provider: 'polza',
          model: 'gpt-5',
          model_providers: {
            polza: polzaProvider,
            local: { name: 'LM Studio', base_url: 'http://127.0.0.1:1234/v1/' },
          },
        })}
        onChange={onChange}
      />,
    )

    await user.selectOptions(screen.getByLabelText('Провайдер'), 'local')

    await waitForEditorValue(onChange, (value) => {
      expect(value.config).toMatchObject({ model_provider: 'local' })
      expect(value.config.model).toBeUndefined()
    })
  })

  it('добавляет провайдера из пресета коллекции и удаляет его', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Harness initial={formValue({})} onChange={onChange} />)

    await user.click(
      screen.getByRole('button', { name: 'Расширенные настройки' }),
    )
    await user.selectOptions(screen.getByLabelText('Пресет'), 'polza')
    await user.click(screen.getByRole('button', { name: 'Добавить пресет' }))

    expect(screen.getByLabelText('Идентификатор провайдера')).toHaveValue(
      'polza',
    )
    expect(screen.getByLabelText('Название')).toHaveValue('Polza.ai')
    await waitForEditorValue(onChange, (value) => {
      expect(value.config).toMatchObject({
        model_providers: { polza: { name: 'Polza.ai' } },
      })
    })

    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    await waitForEditorValue(onChange, (value) => {
      expect(value.config).toEqual({})
    })
  })

  it('добавляет запись массива скилов и заполняет её поля', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<Harness initial={formValue({})} onChange={onChange} />)

    await user.click(
      screen.getByRole('button', { name: 'Расширенные настройки' }),
    )
    const addButtons = screen.getAllByRole('button', {
      name: 'Добавить запись',
    })

    expect(addButtons).toHaveLength(2)
    await user.click(addButtons[1] as HTMLElement)

    await user.type(
      screen.getByLabelText('Путь к SKILL.md'),
      '/skills/demo/SKILL.md',
    )
    await user.click(screen.getByLabelText('Включён'))

    await waitForEditorValue(onChange, (lastValue) => {
      expect(lastValue.config).toMatchObject({
        skills: {
          config: [{ path: '/skills/demo/SKILL.md', enabled: true }],
        },
      })
    })
  })

  it('показывает наследуемые значения и не даёт создавать провайдера в режиме переопределений', () => {
    render(
      <Harness
        allowProviderCreate={false}
        basicGroupIds={['model', 'general']}
        defaults={{
          model_provider: 'polza',
          model_providers: { polza: polzaProvider },
          parallel_tasks: 4,
          approval_policy: 'never',
        }}
        defaultsLabel="Наследуется"
        initial={formValue({})}
      />,
    )

    expect(
      screen.getByRole('option', { name: 'Наследуется: polza' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('option', { name: '+ Добавить нового провайдера…' }),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('Параллельные задачи')).toBeInTheDocument()
    expect(screen.getByText('Наследуется: 4')).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'Наследуется: Никогда' }),
    ).toBeInTheDocument()
  })

  it('показывает замечания валидации от ядра', () => {
    render(
      <Harness
        initial={formValue({})}
        issues={['Поле model должно быть строкой']}
      />,
    )

    expect(
      screen.getByText('Поле model должно быть строкой'),
    ).toBeInTheDocument()
  })
})
