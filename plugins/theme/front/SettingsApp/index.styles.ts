import { styled } from '@linaria/react'

/** Отображает заголовок страницы настроек. */
export const SettingsAppPageTitleStyled = styled.h2`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: clamp(1.35rem, 3vw, 1.8rem);
  line-height: 1.15;
  letter-spacing: -0.025em;
`

/** Отображает заголовок раздела настроек. */
export const SettingsAppSectionTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Отображает пояснение к разделу настроек. */
export const SettingsAppDescriptionStyled = styled.p`
  max-width: 38rem;
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.86rem;
`

/** Формирует адаптивную сетку вариантов темы. */
export const SettingsAppThemeOptionsStyled = styled.div`
  display: grid;
  gap: 0.65rem;

  @media (min-width: 42em) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`

/** Отображает текущее системное или явное состояние темы. */
export const SettingsAppStatusStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Группирует заголовок, пояснение и выбор темы в разделе настроек. */
export const SettingsAppSectionStyled = styled.section`
  display: grid;
  gap: 0.65rem;
`

/** Формирует корневую страницу приложения настроек. */
export const SettingsAppStyled = styled.article`
  display: grid;
  gap: 1.25rem;
  max-width: 44rem;
  padding: clamp(1rem, 3vw, 2rem);
`
