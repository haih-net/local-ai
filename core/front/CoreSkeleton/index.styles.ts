import { styled } from '@linaria/react'

/** Заглушка будущего окна рабочего стола. */
export const CoreSkeletonWindowStyled = styled.div`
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

/** Заглушка панели задач внизу рабочего стола. */
export const CoreSkeletonTaskbarStyled = styled.div`
  height: 3rem;
  background: rgba(44, 0, 30, 0.9);
`

/** Формирует нейтральную поверхность ядра на время загрузки интерфейсных модулей. */
export const CoreSkeletonStyled = styled.div`
  position: fixed;
  inset: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  overflow: hidden;
  background:
    radial-gradient(
      circle at 82% 8%,
      rgba(119, 33, 111, 0.72) 0,
      transparent 46%
    ),
    linear-gradient(135deg, #421a38 0%, #542249 48%, #6b1e60 100%);
`
