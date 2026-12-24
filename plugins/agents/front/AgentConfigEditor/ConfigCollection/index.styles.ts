import { styled } from '@linaria/react'

/** Отображает заголовок коллекции настроек. */
export const AgentConfigEditorConfigCollectionTitleStyled = styled.h4`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.88rem;
`

/** Показывает путь таблицы config.toml, которую формирует коллекция. */
export const AgentConfigEditorConfigCollectionPathStyled = styled.code`
  color: var(--local-ai-color-text-muted);
  font: 400 0.72rem/1.3 var(--local-ai-font-mono);
`

/** Группирует заголовок и путь таблицы коллекции. */
export const AgentConfigEditorConfigCollectionTitleRowStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.45rem;
`

/** Отображает пояснение к коллекции настроек. */
export const AgentConfigEditorConfigCollectionDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.76rem;
  line-height: 1.35;
`

/** Показывает пустое состояние коллекции настроек. */
export const AgentConfigEditorConfigCollectionEmptyStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  font-style: italic;
`

/** Формирует список записей коллекции. */
export const AgentConfigEditorConfigCollectionEntriesStyled = styled.div`
  display: grid;
  gap: 0.55rem;
`

/** Формирует список записей коллекции. */
export const AgentConfigEditorConfigCollectionPresetRowStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.5rem;
`

/** Формирует выпадающий список пресетов коллекции. */
export const AgentConfigEditorConfigCollectionPresetSelectStyled = styled.select`
  min-width: 12rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.8rem/1.35 var(--local-ai-font-sans);

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует подпись поля выбора пресета. */
export const AgentConfigEditorConfigCollectionPresetLabelStyled = styled.label`
  color: var(--local-ai-color-text-muted);
  font-size: 0.74rem;
`

/** Формирует колонку выбора пресета. */
export const AgentConfigEditorConfigCollectionPresetFieldStyled = styled.div`
  display: grid;
  gap: 0.25rem;
`

/** Формирует ряд действий добавления записей. */
export const AgentConfigEditorConfigCollectionActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.5rem;
`

/** Формирует корневой блок коллекции записей настроек. */
export const AgentConfigEditorConfigCollectionStyled = styled.section`
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
`
