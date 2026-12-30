import { styled } from '@linaria/react'

/** Размещает док слева и рабочую область с окнами справа от него. */
export const SystemShellBodyStyled = styled.div`
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: auto minmax(0, 1fr);
  overflow: hidden;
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

/** Формирует корневую оболочку рабочего пространства с верхней панелью. */
export const SystemShellStyled = styled.main`
  position: fixed;
  inset: 0;
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-rows: auto minmax(0, 1fr);
  overflow: hidden;
  background: var(--local-ai-color-desktop);
`
