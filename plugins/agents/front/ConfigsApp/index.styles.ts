import { styled } from '@linaria/react'

/** Отображает заголовок приложения конфигураций. */
export const ConfigsAppTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.2rem, 2.8vw, 1.55rem);
  line-height: 1.15;
`

/** Отображает пояснение к приложению конфигураций. */
export const ConfigsAppDescriptionStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
  line-height: 1.45;
`

/** Формирует шапку приложения конфигураций. */
export const ConfigsAppHeaderStyled = styled.header`
  display: grid;
  gap: 0.25rem;
`

/** Формирует основную двухколоночную область приложения. */
export const ConfigsAppBodyStyled = styled.div`
  display: grid;
  min-height: 0;
  flex: 1;
  gap: 1rem;

  @media (min-width: 48em) {
    grid-template-columns: minmax(13rem, 18rem) minmax(0, 1fr);
  }
`

/** Формирует левую колонку со списком конфигураций. */
export const ConfigsAppListStyled = styled.aside`
  display: grid;
  align-content: start;
  gap: 0.6rem;
  min-height: 0;
`

/** Формирует заголовок списка конфигураций. */
export const ConfigsAppListHeaderStyled = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
`

/** Отображает количество конфигураций. */
export const ConfigsAppListTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.9rem;
`

/** Формирует список доступных конфигураций. */
export const ConfigsAppListItemsStyled = styled.div`
  display: grid;
  gap: 0.4rem;
`

/** Формирует карточку конфигурации в списке. */
export const ConfigsAppListItemStyled = styled.button`
  display: grid;
  gap: 0.2rem;
  padding: 0.55rem 0.65rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  text-align: left;
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 10%,
      transparent
    );
  }
`

/** Отображает название конфигурации в списке. */
export const ConfigsAppListItemNameStyled = styled.span`
  font-size: 0.85rem;
  font-weight: 600;
`

/** Отображает краткую сводку конфигурации в списке. */
export const ConfigsAppListItemSummaryStyled = styled.span`
  color: var(--local-ai-color-text-muted);
  font-size: 0.73rem;
`

/** Формирует правую панель просмотра и редактирования. */
export const ConfigsAppMainStyled = styled.section`
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.75rem;
`

/** Отображает заголовок выбранной конфигурации или формы. */
export const ConfigsAppDetailsTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1.05rem;
`

/** Группирует действия выбранной конфигурации. */
export const ConfigsAppActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`

/** Формирует список свойств выбранной конфигурации. */
export const ConfigsAppPropertiesStyled = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.35rem 0.75rem;
  margin: 0;
  padding: 0.75rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
`

/** Отображает термин свойства конфигурации. */
export const ConfigsAppTermStyled = styled.dt`
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Отображает значение свойства конфигурации. */
export const ConfigsAppValueStyled = styled.dd`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  word-break: break-word;
`

/** Показывает содержимое config.toml в режиме просмотра. */
export const ConfigsAppCodeStyled = styled.pre`
  max-height: 18rem;
  margin: 0;
  padding: 0.75rem;
  overflow: auto;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-text);
  font: 400 0.76rem/1.45 var(--local-ai-font-mono);
  white-space: pre-wrap;
`

/** Формирует поле названия конфигурации. */
export const ConfigsAppFieldStyled = styled.div`
  display: grid;
  gap: 0.3rem;
`

/** Отображает подпись поля конфигурации. */
export const ConfigsAppLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.82rem;
  font-weight: 600;
`

/** Формирует поле ввода названия конфигурации. */
export const ConfigsAppInputStyled = styled.input`
  min-width: 0;
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 400 0.86rem/1.4 var(--local-ai-font-sans);
`

/** Показывает ошибку операции с конфигурацией. */
export const ConfigsAppErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.8rem;
`

/** Показывает служебное состояние загрузки или пустого списка. */
export const ConfigsAppStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.83rem;
`

/** Затемняет фон под диалогом подтверждения удаления. */
export const ConfigsAppConfirmBackdropStyled = styled.div`
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(15 23 42 / 42%);
`

/** Формирует диалог подтверждения удаления конфигурации. */
export const ConfigsAppConfirmStyled = styled.div`
  display: grid;
  width: min(28rem, 100%);
  gap: 0.75rem;
  padding: 1rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-medium);
  background: var(--local-ai-color-panel);
  box-shadow: var(--local-ai-shadow-panel);
`

/** Отображает заголовок подтверждения удаления конфигурации. */
export const ConfigsAppConfirmTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Отображает пояснение к удалению конфигурации. */
export const ConfigsAppConfirmTextStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.82rem;
  line-height: 1.45;
`

/** Группирует кнопки выбора расположения конфигурации. */
export const ConfigsAppScopeStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`

/** Формирует кнопку выбора расположения конфигурации. */
export const ConfigsAppScopeButtonStyled = styled.button`
  padding: 0.35rem 0.7rem;
  border: 1px solid var(--local-ai-color-border-strong);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);
  color: var(--local-ai-color-text);
  font: 600 0.8rem/1.2 var(--local-ai-font-sans);
  cursor: pointer;

  &[aria-pressed='true'] {
    border-color: var(--local-ai-color-accent);
    background: var(--local-ai-color-accent);
    color: var(--local-ai-color-accent-text);
  }
`

/** Формирует корневой контейнер приложения конфигураций. */
export const ConfigsAppStyled = styled.div`
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  gap: 0.85rem;
  overflow-y: auto;
  padding: clamp(0.9rem, 3vw, 1.5rem);
  background: var(--local-ai-color-surface);
`
