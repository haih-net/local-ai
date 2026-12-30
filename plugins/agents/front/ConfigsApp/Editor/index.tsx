import type React from 'react'
import { useMemo } from 'react'
import { FormProvider } from 'react-hook-form'

import { AgentConfigEditor } from '../../AgentConfigEditor'
import { AgentConfigFormContext } from '../../AgentConfigForm/context'
import { useAgentConfigForm } from '../../AgentConfigForm/hooks/useAgentConfigForm'
import type { ConfigsAppEditorProps } from './interfaces'
import { ConfigsAppEditorFormStyled } from './index.styles'

/**
 * Держит форму редактора конфигурации на react-hook-form: поля подписаны на
 * свои значения, а внешняя кнопка сохранения отправляет форму через `form`.
 */
export const ConfigsAppEditor: React.FC<ConfigsAppEditorProps> = ({
  schema,
  value,
  issues,
  disabled = false,
  onSubmit,
  children,
}) => {
  const { form, submit, readValue, replaceValue, readBaseDocument } =
    useAgentConfigForm({
      schema,
      value,
    })

  const handleSubmit = useMemo(() => submit(onSubmit), [onSubmit, submit])
  const formContextValue = useMemo(
    () => ({ readValue, replaceValue, readBaseDocument }),
    [readBaseDocument, readValue, replaceValue],
  )

  return (
    <FormProvider {...form}>
      <AgentConfigFormContext.Provider value={formContextValue}>
        <ConfigsAppEditorFormStyled noValidate onSubmit={handleSubmit}>
          <AgentConfigEditor
            disabled={disabled}
            issues={issues}
            schema={schema}
          />
          {children}
        </ConfigsAppEditorFormStyled>
      </AgentConfigFormContext.Provider>
    </FormProvider>
  )
}
