import { styled } from '@linaria/react'

/** Подсказывает управление сценой поверх канваса и не перехватывает мышь. */
export const Ofis3dAppHintStyled = styled.p`
  position: absolute;
  bottom: 0.55rem;
  left: 0.75rem;
  margin: 0;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  background: color-mix(
    in srgb,
    var(--local-ai-color-surface) 78%,
    transparent
  );
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;
  line-height: 1.3;
  pointer-events: none;
`

/** Показывает выбранного агента в левом верхнем углу сцены. */
export const Ofis3dAppSelectedStyled = styled.p`
  position: absolute;
  top: 0.55rem;
  left: 0.75rem;
  margin: 0;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  background: color-mix(
    in srgb,
    var(--local-ai-color-surface) 78%,
    transparent
  );
  color: var(--local-ai-color-text);
  font-size: 0.72rem;
  line-height: 1.3;
  pointer-events: none;
`

/** Показывает подсказку о загрузке агентов или тяжёлой сцены. */
export const Ofis3dAppLoadingStyled = styled.p`
  display: grid;
  height: 100%;
  margin: 0;
  place-items: center;
  color: var(--local-ai-color-text-muted);
  font-size: 0.84rem;
`

/** Показывает ошибку загрузки списка агентов из ядра. */
export const Ofis3dAppErrorStyled = styled.p`
  display: grid;
  height: 100%;
  margin: 0;
  padding: 1rem;
  place-items: center;
  color: var(--local-ai-color-danger);
  font-size: 0.84rem;
  text-align: center;
`

/** Отображает окно 3D-офиса: сцену на всю область, выбор агента и подсказку. */
export const Ofis3dAppStyled = styled.section`
  position: relative;
  display: grid;
  height: 100%;
  min-height: 22rem;
`
