import { styled } from '@linaria/react'

/** Затемняет рабочий стол под диалогом ярлыка. */
export const SystemShellShortcutDialogBackdropStyled = styled.div`
  position: fixed;
  inset: 0;
  z-index: 32;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: color-mix(
    in srgb,
    var(--local-ai-color-desktop-shade) 55%,
    transparent
  );
`

/** Отображает заголовок диалога ярлыка. */
export const SystemShellShortcutDialogTitleStyled = styled.h3`
  margin: 0;
  color: var(--local-ai-color-text);
  font-size: 1rem;
`

/** Отображает подпись поля диалога ярлыка. */
export const SystemShellShortcutDialogLabelStyled = styled.label`
  color: var(--local-ai-color-text);
  font-size: 0.8rem;
  font-weight: 600;
`

/** Формирует текстовое поле диалога ярлыка. */
export const SystemShellShortcutDialogInputStyled = styled.input`
  min-width: 0;
  padding: 0.42rem 0.55rem;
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

/** Формирует выпадающий список диалога ярлыка. */
export const SystemShellShortcutDialogSelectStyled = styled.select`
  min-width: 0;
  padding: 0.42rem 0.55rem;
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

/** Показывает выбранную иконку ярлыка. */
export const SystemShellShortcutDialogIconPreviewStyled = styled.span`
  display: inline-flex;
  width: 2rem;
  height: 2rem;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface-muted);
  color: var(--local-ai-color-accent);

  & > svg {
    width: 1.1rem;
    height: 1.1rem;
  }
`

/** Группирует превью и выбор иконки ярлыка. */
export const SystemShellShortcutDialogIconRowStyled = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
`

/** Переключает тип цели ярлыка. */
export const SystemShellShortcutDialogTargetKindButtonStyled = styled.button`
  padding: 0.32rem 0.7rem;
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

/** Группирует кнопки выбора типа цели ярлыка. */
export const SystemShellShortcutDialogTargetKindStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`

/** Формирует колонку поля диалога ярлыка. */
export const SystemShellShortcutDialogFieldStyled = styled.div`
  display: grid;
  gap: 0.3rem;
`

/** Показывает ошибку диалога ярлыка. */
export const SystemShellShortcutDialogErrorStyled = styled.p`
  margin: 0;
  color: var(--local-ai-color-danger);
  font-size: 0.78rem;
  line-height: 1.4;
`

/** Размещает действия диалога ярлыка. */
export const SystemShellShortcutDialogActionsStyled = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
`

/** Формирует окно создания и изменения ярлыка. */
export const SystemShellShortcutDialogStyled = styled.div`
  display: grid;
  width: min(26rem, 100%);
  gap: 0.7rem;
  padding: 1rem;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-large);
  background: var(--local-ai-color-surface);
  box-shadow: var(--local-ai-shadow-window);
`
