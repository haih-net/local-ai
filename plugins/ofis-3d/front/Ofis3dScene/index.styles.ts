import { styled } from '@linaria/react'

/** Показывает сообщение, когда браузер не может создать WebGL-контекст сцены. */
export const Ofis3dSceneFallbackStyled = styled.p`
  display: grid;
  height: 100%;
  margin: 0;
  place-items: center;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
`

/** Растягивает канвас сцены на всю область окна приложения. */
export const Ofis3dSceneStyled = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 22rem;
  cursor: grab;
  background: var(--local-ai-color-surface-muted);

  &:active {
    cursor: grabbing;
  }

  & canvas {
    display: block;
    touch-action: none;
  }
`
