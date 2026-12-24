import { styled } from '@linaria/react'

/** Оформляет документ Markdown: заголовки, списки, код, таблицы и формулы. */
export const MarkdownStyled = styled.div`
  color: var(--local-ai-color-text);
  font-size: 0.875rem;
  line-height: 1.55;
  overflow-wrap: anywhere;

  & > :first-child {
    margin-top: 0;
  }

  & > :last-child {
    margin-bottom: 0;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 1rem 0 0.5rem;
    font-weight: 600;
    line-height: 1.25;
  }

  h1 {
    font-size: 1.4em;
  }

  h2 {
    font-size: 1.25em;
  }

  h3 {
    font-size: 1.1em;
  }

  h4,
  h5,
  h6 {
    font-size: 1em;
  }

  p {
    margin: 0.5rem 0;
  }

  ul,
  ol {
    margin: 0.5rem 0;
    padding-left: 1.5rem;
  }

  li + li {
    margin-top: 0.25rem;
  }

  li > p {
    margin: 0.25rem 0;
  }

  blockquote {
    margin: 0.5rem 0;
    padding-left: 0.75rem;
    border-left: 3px solid var(--local-ai-color-border-strong);
    color: var(--local-ai-color-text-muted);
  }

  code,
  kbd {
    padding: 0.1rem 0.3rem;
    border: 1px solid var(--local-ai-color-border);
    border-radius: var(--local-ai-radius-small);
    background: var(--local-ai-color-surface);
    font: 0.9em/1.4 var(--local-ai-font-mono);
  }

  pre {
    margin: 0.5rem 0;
    padding: 0.65rem 0.75rem;
    overflow-x: auto;
    border: 1px solid var(--local-ai-color-border);
    border-radius: var(--local-ai-radius-small);
    background: var(--local-ai-color-surface);
  }

  pre code {
    padding: 0;
    border: 0;
    background: transparent;
    font-size: 0.85em;
    white-space: pre;
  }

  mark {
    color: inherit;
    background: transparent;
    font-weight: 600;
    text-decoration: underline double;
    text-underline-offset: 0.15em;
  }

  img {
    display: block;
    max-width: 100%;
    height: auto;
    border-radius: var(--local-ai-radius-small);
  }

  table {
    width: 100%;
    margin: 0.5rem 0;
    border-collapse: collapse;
    font-size: 0.85em;
  }

  th,
  td {
    padding: 0.3rem 0.5rem;
    border: 1px solid var(--local-ai-color-border);
    text-align: left;
    vertical-align: top;
  }

  th {
    background: var(--local-ai-color-surface);
    font-weight: 600;
  }

  hr {
    margin: 1rem 0;
    border: 0;
    border-top: 1px solid var(--local-ai-color-border);
  }

  ul.contains-task-list,
  .task-list-item {
    padding-left: 0;
    list-style: none;
  }

  .task-list-item input[type='checkbox'] {
    margin-right: 0.4rem;
    vertical-align: middle;
  }

  sub,
  sup {
    position: relative;
    font-size: 0.75em;
    line-height: 0;
    vertical-align: baseline;
  }

  sup {
    top: -0.5em;
  }

  sub {
    bottom: -0.25em;
  }

  .footnotes {
    margin-top: 1.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--local-ai-color-border);
    font-size: 0.9em;
  }

  .katex-display {
    margin: 0.75rem 0;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .token.comment,
  .token.prolog,
  .token.doctype,
  .token.cdata,
  .token.punctuation {
    color: var(--local-ai-color-text-muted);
  }

  .token.property,
  .token.tag,
  .token.boolean,
  .token.number,
  .token.constant,
  .token.symbol,
  .token.deleted,
  .token.regex,
  .token.important,
  .token.variable {
    color: var(--local-ai-color-danger);
  }

  .token.selector,
  .token.attr-name,
  .token.string,
  .token.char,
  .token.builtin,
  .token.inserted {
    color: color-mix(
      in srgb,
      var(--local-ai-color-accent) 55%,
      var(--local-ai-color-text)
    );
  }

  .token.atrule,
  .token.attr-value,
  .token.keyword {
    color: var(--local-ai-color-accent);
  }

  .token.function,
  .token.class-name {
    color: var(--local-ai-color-text);
    font-weight: 600;
  }
`
