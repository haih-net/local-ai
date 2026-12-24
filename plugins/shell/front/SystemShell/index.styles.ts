import { styled } from '@linaria/react'

/** Формирует кнопку создания нового ярлыка рабочего стола. */
export const SystemShellDesktopAddStyled = styled.button`
  display: inline-grid;
  width: 4.5rem;
  justify-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.25rem;
  border: 1px dashed
    color-mix(in srgb, var(--local-ai-color-desktop-text) 55%, transparent);
  border-radius: var(--local-ai-radius-medium);
  background: color-mix(
    in srgb,
    var(--local-ai-color-surface) 16%,
    transparent
  );
  color: var(--local-ai-color-desktop-text);
  font: 500 0.72rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  & > svg {
    width: 1.3rem;
    height: 1.3rem;
  }

  &:hover,
  &:focus-visible {
    background: color-mix(
      in srgb,
      var(--local-ai-color-surface) 30%,
      transparent
    );
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 55%, white);
    outline-offset: 1px;
  }
`

/** Размещает ярлыки приложений и агентов поверх рабочего стола. */
export const SystemShellDesktopShortcutsStyled = styled.div`
  position: absolute;
  top: 0.8rem;
  left: 0.8rem;
  z-index: 1;
  display: none;
  max-height: calc(100% - 1.6rem);
  grid-auto-flow: column;
  grid-template-rows: repeat(6, auto);
  gap: 0.3rem;
  overflow: auto;

  @media (min-width: 48em) {
    display: grid;
  }
`

/** Показывает ошибку операции с ярлыком рабочего стола. */
export const SystemShellAlertStyled = styled.div`
  position: fixed;
  top: 1rem;
  left: 50%;
  z-index: 35;
  max-width: min(30rem, 90vw);
  padding: 0.5rem 0.8rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 45%, transparent);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-danger);
  font-size: 0.8rem;
  box-shadow: var(--local-ai-shadow-panel);
  transform: translateX(-50%);
`

/** Формирует рабочую область с окнами и фоном рабочего стола. */
export const SystemShellDesktopStageStyled = styled.div`
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background:
    radial-gradient(
      ellipse at 18% 86%,
      color-mix(in srgb, var(--local-ai-color-desktop-glow) 38%, transparent) 0,
      transparent 44%
    ),
    radial-gradient(
      circle at 82% 8%,
      color-mix(
          in srgb,
          var(--local-ai-color-desktop-highlight) 72%,
          transparent
        )
        0,
      transparent 46%
    ),
    linear-gradient(
      135deg,
      color-mix(
          in srgb,
          var(--local-ai-color-desktop) 72%,
          var(--local-ai-color-desktop-shade)
        )
        0%,
      var(--local-ai-color-desktop) 48%,
      color-mix(
          in srgb,
          var(--local-ai-color-desktop) 70%,
          var(--local-ai-color-desktop-highlight)
        )
        100%
    );
`

/** Формирует корневую оболочку рабочего пространства. */
export const SystemShellStyled = styled.main`
  position: fixed;
  inset: 0;
  display: grid;
  min-width: 0;
  grid-template-rows: minmax(0, 1fr) auto;
  overflow: hidden;
  background: var(--local-ai-color-desktop);
`
