import { styled } from '@linaria/react'

/** Отображает фирменный знак приложения «О системе». */
export const AboutAppBrandMarkStyled = styled.div`
  display: inline-flex;
  width: 3.5rem;
  height: 3.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 1rem;
  background: linear-gradient(
    145deg,
    var(--local-ai-color-accent),
    var(--local-ai-color-desktop-glow)
  );
  box-shadow: 0 12px 28px
    color-mix(in srgb, var(--local-ai-color-accent) 28%, transparent);
  color: var(--local-ai-color-accent-text);

  & > svg {
    width: 1.65rem;
    height: 1.65rem;
  }
`

/** Отображает название системы в приложении «О системе». */
export const AboutAppTitleStyled = styled.h2`
  margin: 0.25rem 0 0;
  font-size: clamp(1.6rem, 4vw, 2.25rem);
  line-height: 1.05;
  letter-spacing: -0.04em;
`

/** Отображает вводное описание локальной среды. */
export const AboutAppLeadStyled = styled.p`
  max-width: 34rem;
  margin: 0;
  color: var(--local-ai-color-text-muted);
  font-size: clamp(0.95rem, 2vw, 1.05rem);
`

/** Отображает примечание о текущем этапе развития продукта. */
export const AboutAppFoundationNoteStyled = styled.p`
  margin: 0.35rem 0 0;
  padding-top: 1rem;
  border-top: 1px solid var(--local-ai-color-border);
  color: var(--local-ai-color-text-muted);
  font-size: 0.78rem;
`

/** Формирует корневую страницу приложения «О системе». */
export const AboutAppStyled = styled.article`
  display: grid;
  max-width: 42rem;
  gap: 1rem;
  padding: clamp(1.25rem, 5vw, 2.5rem);
`
