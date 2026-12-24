import { styled } from '@linaria/react'

/** Отображает иконку приложения в пункте меню. */
export const StartMenuItemIconStyled = styled.span`
  display: inline-flex;
  width: 2.5rem;
  height: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: var(--local-ai-radius-medium);
  background: color-mix(
    in srgb,
    var(--local-ai-color-accent) 13%,
    var(--local-ai-color-surface)
  );
  color: var(--local-ai-color-accent);

  & > svg {
    width: 1.25rem;
    height: 1.25rem;
  }
`

/** Отображает название приложения в пункте меню. */
export const StartMenuItemLabelStyled = styled.span`
  overflow: hidden;
  font-size: 0.88rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
`

/** Отображает краткое описание приложения в пункте меню. */
export const StartMenuItemDescriptionStyled = styled.span`
  overflow: hidden;
  color: var(--local-ai-color-text-muted);
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
`

/** Группирует название и описание приложения в пункте меню. */
export const StartMenuItemTextStyled = styled.span`
  display: grid;
  min-width: 0;
  gap: 0.1rem;
`

/** Формирует корневой пункт меню и его интерактивные состояния. */
export const StartMenuItemStyled = styled.li`
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr);
  align-items: center;
  gap: 0.7rem;
  width: 100%;
  padding: 0.65rem 0.7rem;
  border: 0;
  border-radius: var(--local-ai-radius-medium);
  background: transparent;
  color: var(--local-ai-color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  outline: none;

  &:hover,
  &:focus-visible {
    background: var(--local-ai-color-surface-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: -3px;
  }
`
