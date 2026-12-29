import { styled } from '@linaria/react'

/** Отображает подпись поля настроек. */
export const AgentConfigEditorConfigFieldLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
`

/** Показывает путь ключа config.toml, который меняет поле. */
export const AgentConfigEditorConfigFieldPathStyled = styled.code`
  color: var(--local-ai-color-text-muted);
  font: 400 0.7rem/1.3 var(--local-ai-font-mono);
`

/** Группирует подпись и путь ключа config.toml. */
export const AgentConfigEditorConfigFieldLabelRowStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.4rem;
`

/** Отображает пояснение к полю настроек. */
export const AgentConfigEditorConfigFieldDescriptionStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
  line-height: 1.35;
`

/** Показывает предупреждение о нежелательной настройке. */
export const AgentConfigEditorConfigFieldWarningStyled = styled.span`
  color: var(--local-ai-color-danger);
  font-size: 0.74rem;
  line-height: 1.35;
`

/** Показывает унаследованное или дефолтное значение пустого поля. */
export const AgentConfigEditorConfigFieldInheritedStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.72rem;
  font-style: italic;
  line-height: 1.35;
`

/** Формирует текстовое поле или список строк. */
export const AgentConfigEditorConfigFieldInputStyled = styled.input`
  min-width: 0;
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.84rem/1.4 var(--local-ai-font-sans);

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует многострочное поле настроек. */
export const AgentConfigEditorConfigFieldTextareaStyled = styled.textarea`
  min-width: 0;
  min-height: 4.5rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.84rem/1.45 var(--local-ai-font-sans);
  resize: vertical;

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 42%, transparent);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует выпадающий список значений. */
export const AgentConfigEditorConfigFieldSelectStyled = styled.select`
  min-width: 0;
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.84rem/1.4 var(--local-ai-font-sans);

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует строку переключателя булевой настройки. */
export const AgentConfigEditorConfigFieldCheckboxRowStyled = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`

/** Группирует поля создания нового провайдера. */
export const AgentConfigEditorConfigFieldProviderFormStyled = styled.div`
  display: grid;
  gap: 0.55rem;
  padding: 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
`

/** Формирует строку действий создания провайдера. */
export const AgentConfigEditorConfigFieldActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`

/** Показывает служебное сообщение или ошибку поля. */
export const AgentConfigEditorConfigFieldMessageStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.76rem;
`

/** Показывает ошибку загрузки списка моделей. */
export const AgentConfigEditorConfigFieldErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.76rem;
`

/** Формирует корневую колонку поля настроек. */
export const AgentConfigEditorConfigFieldStyled = styled.div`
  display: grid;
  gap: 0.3rem;
`
