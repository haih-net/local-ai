import { styled } from '@linaria/react'

/** Отображает название системы в заголовке меню. */
export const StartMenuSystemNameStyled = styled.div`
  color: var(--local-ai-color-text);
  font-size: 1rem;
  font-weight: 750;
  letter-spacing: -0.01em;
`

/** Отображает пояснение к списку приложений в меню. */
export const StartMenuHintStyled = styled.div`
  margin-top: 0.15rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Группирует название системы и пояснение в заголовке меню. */
export const StartMenuHeaderStyled = styled.div`
  padding: 1rem 1rem 0.75rem;
`

/** Формирует прокручиваемый список приложений меню. */
export const StartMenuItemsStyled = styled.ul`
  display: grid;
  margin: 0;
  gap: 0.2rem;
  padding: 0.35rem;
  list-style: none;
  overflow: auto;
`

/** Формирует панель меню с адаптивным положением и анимацией появления. */
export const StartMenuPanelStyled = styled.div`
  position: absolute;
  right: 0.5rem;
  bottom: 0.5rem;
  left: 0.5rem;
  display: flex;
  width: auto;
  max-height: calc(100% - 1.5rem);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-large);
  background: var(--local-ai-color-panel);
  box-shadow: var(--local-ai-shadow-panel);
  backdrop-filter: blur(22px) saturate(130%);
  pointer-events: auto;
  transform-origin: bottom left;
  animation: start-menu-in 140ms ease-out;

  @keyframes start-menu-in {
    from {
      opacity: 0;
      transform: translateY(0.5rem) scale(0.98);
    }
  }

  @media (min-width: 36em) {
    right: auto;
    bottom: 0.75rem;
    left: 0.75rem;
    width: min(26rem, calc(100% - 1.5rem));
  }
`

/** Формирует корневой слой меню «Пуск» поверх содержимого рабочего стола. */
export const StartMenuStyled = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1000;
  pointer-events: none;
`
