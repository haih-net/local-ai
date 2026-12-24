import { styled } from '@linaria/react'

/** Отображает заголовок ключа записи коллекции. */
export const AgentConfigEditorConfigCollectionEntryKeyLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.78rem;
  font-weight: 600;
`

/** Формирует поле ключа записи коллекции. */
export const AgentConfigEditorConfigCollectionEntryKeyInputStyled = styled.input`
  min-width: 0;
  flex: 1;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font: 500 0.8rem/1.35 var(--local-ai-font-mono);

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Показывает нарушение в ключе записи коллекции. */
export const AgentConfigEditorConfigCollectionEntryErrorStyled = styled.span`
  color: var(--local-ai-color-danger);
  font-size: 0.74rem;
`

/** Группирует поля ключа и пояснение. */
export const AgentConfigEditorConfigCollectionEntryKeyStyled = styled.div`
  display: grid;
  gap: 0.25rem;
`

/** Формирует строку с полем ключа и действием удаления. */
export const AgentConfigEditorConfigCollectionEntryHeaderStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.5rem;
`

/** Формирует поля одной записи коллекции. */
export const AgentConfigEditorConfigCollectionEntryFieldsStyled = styled.div`
  display: grid;
  gap: 0.5rem;
`

/** Формирует карточку записи коллекции настроек. */
export const AgentConfigEditorConfigCollectionEntryStyled = styled.div`
  display: grid;
  gap: 0.55rem;
  padding: 0.7rem;
  border: 1px dashed var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
`
