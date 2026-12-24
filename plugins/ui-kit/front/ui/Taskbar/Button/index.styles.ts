import { styled } from '@linaria/react'

/** Отображает подпись кнопки панели задач на широких экранах. */
export const TaskbarButtonLabelStyled = styled.span`
  display: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (min-width: 36em) {
    display: inline;
  }
`

/** Формирует корневую кнопку панели задач и её состояния активности. */
export const TaskbarButtonStyled = styled.button`
  position: relative;
  display: inline-flex;
  min-width: 2.4rem;
  max-width: 3rem;
  height: 2.4rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--local-ai-radius-small);
  background: transparent;
  color: var(--local-ai-color-taskbar-text);
  font: 600 0.78rem/1 var(--local-ai-font-sans);
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--local-ai-color-taskbar-hover);
  }

  &:focus-visible {
    outline: 3px solid
      color-mix(in srgb, var(--local-ai-color-accent) 52%, white);
    outline-offset: -3px;
  }

  &[data-active='true'] {
    background: var(--local-ai-color-taskbar-active);
  }

  &::after {
    position: absolute;
    right: 28%;
    bottom: 0.2rem;
    left: 28%;
    height: 0.16rem;
    border-radius: 99px;
    background: transparent;
    content: '';
  }

  &[data-active='true']::after {
    background: color-mix(in srgb, var(--local-ai-color-accent) 65%, white);
  }

  &[data-emphasis='start'] {
    background: color-mix(
      in srgb,
      var(--local-ai-color-accent) 72%,
      transparent
    );
    color: #ffffff;
  }

  &[data-emphasis='start']:hover,
  &[data-emphasis='start'][data-active='true'] {
    background: var(--local-ai-color-accent);
  }

  &[data-minimized='true'] {
    opacity: 0.72;
  }

  & > svg {
    width: 1.15rem;
    height: 1.15rem;
    flex: 0 0 auto;
  }

  @media (min-width: 36em) {
    max-width: 11rem;
    padding: 0 0.7rem;
  }
`
