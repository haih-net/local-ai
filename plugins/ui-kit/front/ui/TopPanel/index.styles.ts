import { styled } from '@linaria/react'

/** Размещает левую область верхней панели с кнопкой «Пуск». */
export const TopPanelStartStyled = styled.div`
  display: flex;
  align-items: center;
`

/** Организует основное содержимое верхней панели с горизонтальным сжатием. */
export const TopPanelContentStyled = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.45rem;
  overflow: hidden;
`

/** Размещает правую область верхней панели с часами. */
export const TopPanelTrailingStyled = styled.div`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.15rem;

  @media (min-width: 36em) {
    padding: 0 0.45rem;
  }
`

/** Формирует корневую верхнюю системную панель рабочего стола. */
export const TopPanelStyled = styled.header`
  position: relative;
  z-index: 1200;
  display: grid;
  min-height: 2.5rem;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.45rem;
  padding: 0.2rem 0.5rem;
  border-bottom: 1px solid var(--local-ai-color-taskbar-border);
  background: var(--local-ai-color-taskbar);
  box-shadow: 0 8px 30px var(--local-ai-shadow-color);
  color: var(--local-ai-color-taskbar-text);
  backdrop-filter: blur(20px) saturate(130%);
`
