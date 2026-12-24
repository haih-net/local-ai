import { styled } from '@linaria/react'

/** Оформляет редактор Markdown и приводит переменные MDXEditor к палитре темы. */
export const MarkdownEditorStyled = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 80dvh;
  overflow: auto;
  border: 1px solid var(--local-ai-color-border);
  border-radius: var(--local-ai-radius-small);
  background: var(--local-ai-color-surface);

  .content {
    min-height: 8rem;
    padding: 0.65rem 0.75rem;
    outline: none;
  }

  :global(.mdxeditor.local-ai-markdown-editor),
  :global(.mdxeditor-popup-container.local-ai-markdown-editor) {
    --basePageBg: var(--local-ai-color-surface);
    --baseBase: var(--local-ai-color-surface-muted);
    --baseBgSubtle: var(--local-ai-color-surface-muted);
    --baseBg: var(--local-ai-color-surface-hover);
    --baseBgHover: var(--local-ai-color-surface-hover);
    --baseBgActive: var(--local-ai-color-surface-hover);
    --baseLine: var(--local-ai-color-border);
    --baseBorder: var(--local-ai-color-border);
    --baseBorderHover: var(--local-ai-color-border-strong);
    --baseSolid: var(--local-ai-color-text-muted);
    --baseSolidHover: var(--local-ai-color-text);
    --baseText: var(--local-ai-color-text);
    --baseTextContrast: var(--local-ai-color-text);
    --accentSolid: var(--local-ai-color-accent);
    --accentSolidHover: var(--local-ai-color-accent-hover);
    --accentText: var(--local-ai-color-accent);
    --accentBorder: var(--local-ai-color-border-strong);
    --accentBg: var(--local-ai-color-surface-hover);
    --accentBgHover: var(--local-ai-color-surface-hover);
    --accentBgActive: var(--local-ai-color-surface-hover);
    --error-color: var(--local-ai-color-danger);
    --font-body: var(--local-ai-font-sans);
    --font-mono: var(--local-ai-font-mono);
  }

  :global(.mdxeditor-popup-container.local-ai-markdown-editor) {
    z-index: 1200;
  }
`
