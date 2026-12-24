import { styled } from '@linaria/react'

/** Размещает кнопку открытия меню «Пуск». */
export const TaskbarStartStyled = styled.div`
  display: flex;
  align-items: center;
`

/** Организует содержимое с запущенными приложениями и горизонтальную прокрутку. */
export const TaskbarRunningStyled = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.3rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`

/** Размещает дополнительное содержимое справа на панели задач. */
export const TaskbarTrailingStyled = styled.div`
  display: flex;
  align-items: center;
  padding: 0 0.15rem;

  @media (min-width: 36em) {
    padding: 0 0.45rem;
  }
`

/** Формирует корневую панель задач и задаёт её сетку и оформление. */
export const TaskbarStyled = styled.nav`
  position: relative;
  z-index: 1100;
  display: grid;
  min-height: 3rem;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.5rem;
  border-top: 1px solid var(--local-ai-color-taskbar-border);
  background: var(--local-ai-color-taskbar);
  box-shadow: 0 -8px 30px var(--local-ai-shadow-color);
  color: var(--local-ai-color-taskbar-text);
  backdrop-filter: blur(20px) saturate(130%);
`
