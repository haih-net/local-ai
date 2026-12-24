import { styled } from '@linaria/react'

/** Отображает иконку приложения внутри ярлыка. */
export const DesktopShortcutIconStyled = styled.span`
  display: inline-flex;
  width: 2.4rem;
  height: 2.4rem;
  align-items: center;
  justify-content: center;
  border: 1px solid color-mix(in srgb, white 54%, transparent);
  border-radius: 0.7rem;
  background: color-mix(
    in srgb,
    var(--local-ai-color-surface) 84%,
    transparent
  );
  box-shadow: 0 8px 22px
    color-mix(in srgb, var(--local-ai-shadow-color) 65%, transparent);
  color: var(--local-ai-color-accent);
  backdrop-filter: blur(12px);

  & > svg {
    width: 1.2rem;
    height: 1.2rem;
  }
`

/** Отображает подпись приложения под иконкой ярлыка. */
export const DesktopShortcutLabelStyled = styled.span`
  max-width: 100%;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.25;
  overflow-wrap: anywhere;
  text-align: center;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);
`

/** Формирует корневую кнопку ярлыка рабочего стола и её состояния. */
export const DesktopShortcutStyled = styled.button`
  display: inline-grid;
  width: 4.5rem;
  justify-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.25rem;
  border: 1px solid transparent;
  border-radius: var(--local-ai-radius-medium);
  background: transparent;
  color: var(--local-ai-color-desktop-text);
  cursor: pointer;

  &:hover,
  &:focus-visible {
    border-color: color-mix(
      in srgb,
      var(--local-ai-color-surface) 48%,
      transparent
    );
    background: color-mix(
      in srgb,
      var(--local-ai-color-surface) 28%,
      transparent
    );
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 55%, white);
    outline-offset: 1px;
  }
`
