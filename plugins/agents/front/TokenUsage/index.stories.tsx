import type { Meta, StoryObj } from '@storybook/react-vite'

import { TokenUsage } from '.'

const meta = {
  title: 'Агенты/Расход токенов',
  component: TokenUsage,
  args: {
    content: {
      kind: 'context',
      context: { tokens: 27_600, window: 122_000, estimated: false },
    },
  },
} satisfies Meta<typeof TokenUsage>

/** Контекст диалога с известным окном: «27,6 тыс. / 122 тыс. (23%)». */
export const КонтекстСОкном: StoryObj<typeof meta> = {}

/** Контекст без известного окна: показываются только токены без процента. */
export const КонтекстБезОкна: StoryObj<typeof meta> = {
  args: {
    content: {
      kind: 'context',
      context: { tokens: 27_600, window: null, estimated: false },
    },
  },
}

/** Локально оценённый контекст: значение помечено знаком приближения. */
export const КонтекстОценка: StoryObj<typeof meta> = {
  args: {
    content: {
      kind: 'context',
      context: { tokens: 12_400, window: 122_000, estimated: true },
    },
  },
}

/** Расход хода «вход / кеш / выход»; подробности открываются наведением или фокусом. */
export const РасходХода: StoryObj<typeof meta> = {
  args: {
    content: {
      kind: 'turn',
      usage: {
        inputTokens: 27_600,
        cachedInputTokens: 26_500,
        cacheWriteInputTokens: 0,
        outputTokens: 296,
        reasoningOutputTokens: 160,
        totalTokens: 27_896,
      },
    },
  },
}

/** Без событий token.usage блок не отображается: ни пустого, ни нулевого. */
export const БезДанных: StoryObj<typeof meta> = {
  args: { content: undefined },
}

export default meta
