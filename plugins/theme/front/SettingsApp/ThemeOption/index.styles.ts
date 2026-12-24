import { styled } from '@linaria/react'

/** Отображает иконку варианта темы. */
export const SettingsThemeOptionIconStyled = styled.span`
  display: inline-flex;
  width: 2.25rem;
  height: 2.25rem;
  align-items: center;
  justify-content: center;
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-control);
  color: var(--local-ai-color-accent);

  & > svg {
    width: 1.1rem;
    height: 1.1rem;
  }
`

/** Отображает название варианта темы. */
export const SettingsThemeOptionNameStyled = styled.strong`
  font-size: 0.92rem;
`

/** Отображает пояснение варианта темы. */
export const SettingsThemeOptionCaptionStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Группирует название и пояснение варианта темы. */
export const SettingsThemeOptionTextStyled = styled.div`
  display: grid;
  gap: 0.2rem;
`

/** Отображает индикатор выбранного варианта темы. */
export const SettingsThemeOptionRadioIndicatorStyled = styled.span`
  width: 1rem;
  height: 1rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: 50%;
  background: var(--local-ai-color-surface);

  &[data-selected='true'] {
    border: 0.28rem solid var(--local-ai-color-accent);
  }
`

/** Формирует карточку варианта темы и её интерактивные состояния. */
export const SettingsThemeOptionStyled = styled.label`
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.8rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  cursor: pointer;
  transition:
    border-color 120ms ease,
    background-color 120ms ease,
    box-shadow 120ms ease;

  &:hover {
    background: var(--local-ai-color-surface-hover);
  }

  &:focus-within {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &[data-selected='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 10%,
      var(--local-ai-color-surface)
    );
    box-shadow: inset 0 0 0 1px var(--local-ai-color-accent);
  }
`
