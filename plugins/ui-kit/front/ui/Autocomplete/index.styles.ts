import { styled } from '@linaria/react'

/** Отображает подпись поля автокомплита. */
export const AutocompleteLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
`

/** Формирует строку ввода и кнопки очистки. */
export const AutocompleteControlStyled = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`

/** Формирует текстовое поле поиска по вариантам. */
export const AutocompleteInputStyled = styled.input`
  width: 100%;
  min-height: 2.25rem;
  padding: 0.45rem 2rem 0.45rem 0.65rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.875rem/1.3 var(--local-ai-font-sans);

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 1px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует кнопку очистки выбранного значения. */
export const AutocompleteClearStyled = styled.button`
  position: absolute;
  right: 0.3rem;
  display: inline-flex;
  width: 1.5rem;
  height: 1.5rem;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--local-ai-color-text-muted);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--local-ai-color-surface-hover);
    color: var(--local-ai-color-text);
  }
`

/** Формирует выпадающий список вариантов под полем. */
export const AutocompleteListStyled = styled.ul`
  position: absolute;
  z-index: 40;
  top: calc(100% + 0.25rem);
  right: 0;
  left: 0;
  display: grid;
  max-height: 18rem;
  margin: 0;
  padding: 0.25rem;
  overflow: auto;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-panel);
  box-shadow: var(--local-ai-shadow-panel);
  list-style: none;
`

/** Отображает служебное состояние списка: загрузку или отсутствие вариантов. */
export const AutocompleteStateStyled = styled.li`
  padding: 0.55rem;
  color: var(--local-ai-color-text-muted);
  font-size: 0.8rem;
`

/** Формирует корневой контейнер автокомплита. */
export const AutocompleteStyled = styled.div`
  position: relative;
  display: grid;
  gap: 0.3rem;
`
