import { styled } from '@linaria/react'

/** Формирует вертикальный док приложений у левого края рабочего стола. */
export const DockStyled = styled.nav`
  position: relative;
  z-index: 1100;
  display: flex;
  width: 3.75rem;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.5rem 0.3rem;
  overflow-x: hidden;
  overflow-y: auto;
  border-right: 1px solid var(--local-ai-color-taskbar-border);
  background: var(--local-ai-color-taskbar);
  box-shadow: 8px 0 30px var(--local-ai-shadow-color);
  color: var(--local-ai-color-taskbar-text);
  backdrop-filter: blur(20px) saturate(130%);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`
