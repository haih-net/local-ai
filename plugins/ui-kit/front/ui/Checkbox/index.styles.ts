import { styled } from '@linaria/react'

/** Отображает прозрачное поле ввода поверх квадрата флажка. */
export const CheckboxInputStyled = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }
`

/** Отображает отметку внутри выбранного флажка. */
export const CheckboxMarkStyled = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;

  & > svg {
    width: 0.75rem;
    height: 0.75rem;
  }
`

/** Отображает визуальный квадрат флажка и меняет его при выборе. */
export const CheckboxControlStyled = styled.span`
  position: relative;
  display: inline-grid;
  width: 1rem;
  height: 1rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-accent-text);

  &[data-selected='true'] {
    border-color: var(--local-ai-color-accent);
    background: var(--local-ai-color-accent);
  }
`

/** Отображает подпись флажка. */
export const CheckboxLabelStyled = styled.span`
  color: var(--local-ai-color-text);
  font: 400 0.82rem/1.3 var(--local-ai-font-sans);
`

/** Формирует корневой контейнер флажка с подписью. */
export const CheckboxStyled = styled.label`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  user-select: none;

  &[data-disabled='true'] {
    cursor: not-allowed;
    opacity: 0.6;
  }
`
