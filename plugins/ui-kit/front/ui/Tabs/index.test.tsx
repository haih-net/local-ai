import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Tabs } from '.'

const items = [
  { id: 'readable', label: 'Читабельно', content: 'Читаемый текст' },
  { id: 'raw', label: 'Сырой JSON', content: '{"model":"gpt-5"}' },
]

describe('Tabs', () => {
  it('показывает первую вкладку по умолчанию и переключает содержимое по клику', async () => {
    const user = userEvent.setup()

    render(<Tabs items={items} label="Вид содержимого" />)

    expect(screen.getByRole('tab', { name: 'Читабельно' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Читаемый текст')

    await user.click(screen.getByRole('tab', { name: 'Сырой JSON' }))

    expect(screen.getByRole('tab', { name: 'Сырой JSON' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tabpanel')).toHaveTextContent('{"model":"gpt-5"}')
  })

  it('открывает вкладку, переданную как выбранная по умолчанию', () => {
    render(
      <Tabs defaultSelectedId="raw" items={items} label="Вид содержимого" />,
    )

    expect(screen.getByRole('tabpanel')).toHaveTextContent('{"model":"gpt-5"}')
  })

  it('переключает вкладки стрелками и возвращает фокус на выбранную', async () => {
    const user = userEvent.setup()

    render(<Tabs items={items} label="Вид содержимого" />)

    await user.tab()
    expect(screen.getByRole('tab', { name: 'Читабельно' })).toHaveFocus()

    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('tab', { name: 'Сырой JSON' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Сырой JSON' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tabpanel')).toHaveTextContent('{"model":"gpt-5"}')

    await user.keyboard('{ArrowLeft}')

    expect(screen.getByRole('tab', { name: 'Читабельно' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Читаемый текст')
  })

  it('сообщает управляемому родителю о выборе вкладки', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()

    render(
      <Tabs
        items={items}
        label="Вид содержимого"
        onSelect={onSelect}
        selectedId="readable"
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Сырой JSON' }))

    expect(onSelect).toHaveBeenCalledWith('raw')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Читаемый текст')
  })

  it('ничего не отображает при пустом списке вкладок', () => {
    const { container } = render(<Tabs items={[]} label="Вид содержимого" />)

    expect(container).toBeEmptyDOMElement()
  })
})
