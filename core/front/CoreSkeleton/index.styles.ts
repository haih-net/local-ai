import { styled } from '@linaria/react'

/** Заглушка верхней системной панели на время загрузки интерфейса. */
export const CoreSkeletonTopPanelStyled = styled.div`
  grid-area: panel;
  height: 2.5rem;
  background: rgba(44, 0, 30, 0.9);
`

/** Заглушка вертикального дока приложений слева на время загрузки интерфейса. */
export const CoreSkeletonDockStyled = styled.div`
  grid-area: dock;
  width: 3.75rem;
  background: rgba(44, 0, 30, 0.9);
`

/** Заглушка будущего окна рабочего стола. */
export const CoreSkeletonWindowStyled = styled.div`
  grid-area: window;
  align-self: center;
  justify-self: center;
  width: min(52rem, 72vw);
  height: min(28rem, 58vh);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.14);
  animation: core-skeleton-pulse 1.4s ease-in-out infinite;

  @keyframes core-skeleton-pulse {
    0%,
    100% {
      opacity: 0.55;
    }

    50% {
      opacity: 0.95;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`

/** Формирует нейтральную поверхность ядра на время загрузки интерфейсных модулей. */
export const CoreSkeletonStyled = styled.div`
  position: fixed;
  inset: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas:
    'panel panel'
    'dock window';
  overflow: hidden;
  background:
    radial-gradient(
      circle at 82% 8%,
      rgba(119, 33, 111, 0.72) 0,
      transparent 46%
    ),
    linear-gradient(135deg, #421a38 0%, #542249 48%, #6b1e60 100%);
`
