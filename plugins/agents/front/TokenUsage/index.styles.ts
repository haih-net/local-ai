import { styled } from '@linaria/react'

/** Заголовок тултипа с названием блока. */
export const TokenUsageTooltipTitleStyled = styled.span`
  color: var(--local-ai-color-text);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
`

/** Название показателя в строке тултипа. */
export const TokenUsageTooltipTermStyled = styled.dt`
  color: var(--local-ai-color-text-muted);
`

/** Значение показателя в строке тултипа. */
export const TokenUsageTooltipValueStyled = styled.dd`
  margin: 0;
  color: var(--local-ai-color-text);
  font: 500 0.75rem/1.4 var(--local-ai-font-mono);
  text-align: right;
  white-space: nowrap;
`

/** Пояснение к цифрам в тултипе. */
export const TokenUsageTooltipNoteStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;
  line-height: 1.4;
`

/** Строка «показатель — значение» в тултипе. */
export const TokenUsageTooltipRowStyled = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
`

/** Список показателей в тултипе. */
export const TokenUsageTooltipRowsStyled = styled.dl`
  display: grid;
  gap: 0.2rem;
  margin: 0;
`

/** Всплывающая подсказка с полными числами и пояснением. */
export const TokenUsageTooltipStyled = styled.div`
  position: absolute;
  z-index: 30;
  top: calc(100% + 0.35rem);
  left: 0;
  display: grid;
  gap: 0.35rem;
  width: max-content;
  max-width: min(20rem, calc(100vw - 2rem));
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  box-shadow: 0 8px 24px color-mix(in srgb, #000 22%, transparent);
  color: var(--local-ai-color-text);
  font: 400 0.75rem/1.4 var(--local-ai-font-sans);
  text-align: left;
  white-space: normal;
`

/** Подпись блока расхода токенов. */
export const TokenUsageLabelStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font: 500 0.66rem/1.4 var(--local-ai-font-sans);
  letter-spacing: 0.02em;
  text-transform: uppercase;
`

/** Фокусируемое значение с компактными числами и тултипом. */
export const TokenUsageValueStyled = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
  border-radius: 0.2rem;
  color: var(--local-ai-color-text);
  cursor: default;

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }
`

/** Корневой контейнер компактного блока расхода токенов. */
export const TokenUsageStyled = styled.div`
  display: inline-flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.35rem;
  max-width: 100%;
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: 999px;
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.72rem/1.4 var(--local-ai-font-mono);
  white-space: nowrap;
`
