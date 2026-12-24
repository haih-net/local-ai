import { styled } from '@linaria/react'

/** Отображает заголовок группы настроек. */
export const AgentConfigEditorGroupTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.95rem;
`

/** Отображает пояснение к группе настроек. */
export const AgentConfigEditorGroupDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Формирует блок группы настроек. */
export const AgentConfigEditorGroupStyled = styled.section`
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-surface);
`

/** Формирует вертикальный список групп и коллекций. */
export const AgentConfigEditorSectionsStyled = styled.div`
  display: grid;
  gap: 0.75rem;
`

/** Показывает заголовок раздела верхнеуровневых коллекций. */
export const AgentConfigEditorCollectionsTitleStyled = styled.h3`
  margin: 0.5rem 0 0;
  color: var(--local-ai-color-text);
  font-size: 0.95rem;
`

/** Отображает список ошибок конфигурации. */
export const AgentConfigEditorIssuesStyled = styled.ul`
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0.6rem 0.8rem 0.6rem 1.5rem;
  border: 1px solid
    color-mix(in srgb, var(--local-ai-color-danger) 45%, transparent);
  border-radius: var(--local-ai-radius-small);
  background: color-mix(in srgb, var(--local-ai-color-danger) 10%, transparent);
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Показывает текст ошибки разбора TOML. */
export const AgentConfigEditorErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
`

/** Формирует поле сырого TOML. */
export const AgentConfigEditorRawTextareaStyled = styled.textarea`
  min-height: 16rem;
  padding: 0.65rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.8rem/1.45 var(--local-ai-font-mono);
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

/** Переключает режим редактирования конфигурации. */
export const AgentConfigEditorModeButtonStyled = styled.button`
  padding: 0.3rem 0.7rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: 999px;
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 500 0.78rem/1.3 var(--local-ai-font-sans);
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: var(--local-ai-color-accent);
    color: var(--local-ai-color-accent-text);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Группирует переключатель режимов редактора. */
export const AgentConfigEditorModeSwitchStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
`

/** Раскрывает расширенные группы и коллекции настроек Codex. */
export const AgentConfigEditorAdvancedToggleStyled = styled.button`
  justify-self: start;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 600 0.8rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--local-ai-color-surface-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`

/** Формирует корневой контейнер редактора конфигурации агента. */
export const AgentConfigEditorStyled = styled.div`
  display: grid;
  gap: 0.75rem;
  min-width: 0;
`
