import type { ServerPlugin } from '@local-ai/plugin-contracts/server'

import { OpenAiCompatibleAdapter } from './OpenAiCompatibleAdapter'

/** Регистрирует общий OpenAI-совместимый адаптер внутри изолированного worker. */
const plugin: ServerPlugin = {
  id: 'provider-openai',
  activate(context) {
    context.registerAgentAdapter(new OpenAiCompatibleAdapter())
  },
}

export default plugin
