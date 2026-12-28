import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MOCK_MODEL_REQUEST_BODY } from '../mockRequest'
import { ModelRequestsAppRequestView } from '.'

describe('ModelRequestsAppRequestView', () => {
  it('по умолчанию показывает читабельный Markdown с разделами запроса', () => {
    render(<ModelRequestsAppRequestView body={MOCK_MODEL_REQUEST_BODY} />)

    expect(screen.getByRole('tab', { name: 'Читабельно' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByRole('heading', { name: 'Параметры запроса' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Общие инструкции' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Диалог' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Доступные инструменты' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Вызовы инструментов и рассуждения',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Ты — бизнес-аналитик компании/),
    ).toBeInTheDocument()
    expect(screen.getByText('Привет')).toBeInTheDocument()
  })

  it('переключается на сырой JSON и показывает тело целиком', async () => {
    const user = userEvent.setup()

    render(<ModelRequestsAppRequestView body={MOCK_MODEL_REQUEST_BODY} />)

    await user.click(screen.getByRole('tab', { name: 'Сырой JSON' }))

    expect(screen.getByRole('tab', { name: 'Сырой JSON' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByText(/"model": "deepseek\/deepseek-v4.1-flash-1214"/),
    ).toBeInTheDocument()
  })

  it('показывает исходный текст, если тело не удалось разобрать как JSON', () => {
    render(<ModelRequestsAppRequestView body="сырой текст" />)

    expect(
      screen.getByText(/Тело запроса не удалось разобрать как JSON/),
    ).toBeInTheDocument()
    expect(screen.getByText('сырой текст')).toBeInTheDocument()
  })
})
