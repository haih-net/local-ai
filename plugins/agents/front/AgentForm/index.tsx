import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument } from '../api/contracts'
import { AgentConfigForm } from '../AgentConfigForm'
import { AgentFormConfigCard } from './ConfigCard'
import { useAgentForm } from './hooks/useAgentForm'
import type { AgentFormProps } from './interfaces'
import {
  AgentFormActionsStyled,
  AgentFormConfigListStyled,
  AgentFormConfigStyled,
  AgentFormErrorStyled,
  AgentFormFieldStyled,
  AgentFormHintStyled,
  AgentFormInputStyled,
  AgentFormLabelStyled,
  AgentFormScopeButtonStyled,
  AgentFormScopeStyled,
  AgentFormSectionTitleStyled,
  AgentFormStatusStyled,
  AgentFormStyled,
  AgentFormTitleStyled,
} from './index.styles'

/** Пустой базовый документ: форма новой конфигурации берёт значения из схемы. */
const EMPTY_CONFIG_DOCUMENT: AgentConfigDocument = {}

/** Поля личных инструкций агента: показываются сразу под именем. */
const LEADING_SETTINGS_FIELDS: readonly (readonly string[])[] = [
  ['instructions'],
  ['developer_instructions'],
]

const CONFIG_FORM_ID = 'agent-form-config-form'
const SETTINGS_FORM_ID = 'agent-form-settings-form'

/**
 * Показывает одного агента одной формой без шагов: имя, личные инструкции,
 * главные настройки с раскрытием до полной формы и выбор или создание
 * конфигурации. Работает и для создания, и для редактирования.
 */
export const AgentForm: React.FC<AgentFormProps> = ({
  mode,
  agent,
  defaultName,
  defaultConfigScope,
  title,
  onSaved,
  onCancel,
}) => {
  const form = useAgentForm({
    mode,
    ...(agent === undefined ? {} : { agent }),
    ...(defaultName === undefined ? {} : { defaultName }),
    ...(defaultConfigScope === undefined ? {} : { defaultConfigScope }),
    onSaved,
  })

  /** Закрывает форму без сохранения изменений. */
  const handleCancel = useCallback((): void => {
    onCancel()
  }, [onCancel])

  if (form.isLoading) {
    return (
      <AgentFormStyled>
        <AgentFormStatusStyled role="status">
          Загрузка данных агента…
        </AgentFormStatusStyled>
      </AgentFormStyled>
    )
  }

  if (form.loadError !== undefined) {
    return (
      <AgentFormStyled>
        <AgentFormErrorStyled role="alert">
          {form.loadError}
        </AgentFormErrorStyled>
        <AgentFormActionsStyled>
          <Button onPress={form.reload} variant="primary">
            Повторить
          </Button>
          <Button onPress={handleCancel} variant="ghost">
            Отмена
          </Button>
        </AgentFormActionsStyled>
      </AgentFormStyled>
    )
  }

  const heading =
    title ?? (mode === 'edit' ? 'Редактирование агента' : 'Новый агент')

  const primaryLabel =
    mode === 'edit' ? 'Сохранить изменения' : 'Создать агента'

  const isSaveDisabled =
    form.isCreatingConfig || form.isSavingConfig || form.isSavingAgent

  return (
    <AgentFormStyled>
      <AgentFormTitleStyled>{heading}</AgentFormTitleStyled>

      <AgentFormFieldStyled>
        <AgentFormLabelStyled htmlFor="agent-form-name">
          Имя агента
        </AgentFormLabelStyled>
        <AgentFormInputStyled
          disabled={form.isSavingAgent}
          id="agent-form-name"
          onChange={form.handleNameChange}
          value={form.name}
        />
        {form.nameError === undefined ? null : (
          <AgentFormErrorStyled role="alert">
            {form.nameError}
          </AgentFormErrorStyled>
        )}
      </AgentFormFieldStyled>

      {form.settingsSchema === undefined ? null : (
        <AgentConfigForm
          allowProviderCreate={false}
          defaults={
            form.isCreatingConfig ? undefined : form.selectedConfig?.config
          }
          defaultsLabel={form.isCreatingConfig ? 'По умолчанию' : 'Наследуется'}
          disabled={form.isSavingAgent}
          formId={SETTINGS_FORM_ID}
          leadingFieldPaths={LEADING_SETTINGS_FIELDS}
          mode={form.settingsFormMode}
          onChange={form.setSettingsEditorValue}
          onModeChange={form.onSettingsFormModeChange}
          onSubmit={form.saveAgent}
          schema={form.settingsSchema}
          showSubmitAction={false}
          value={form.settingsEditorValue}
        />
      )}

      <AgentFormConfigStyled>
        {form.isCreatingConfig ? (
          <>
            <AgentFormSectionTitleStyled>
              Новая конфигурация Codex
            </AgentFormSectionTitleStyled>
            <AgentFormHintStyled>
              Конфигурация хранит провайдера, модель и общие параметры.
              Несколько агентов могут использовать одну конфигурацию со своими
              личными настройками.
            </AgentFormHintStyled>
            <AgentFormFieldStyled>
              <AgentFormLabelStyled htmlFor="agent-form-config-name">
                Название конфигурации
              </AgentFormLabelStyled>
              <AgentFormInputStyled
                disabled={form.isSavingConfig}
                id="agent-form-config-name"
                onChange={form.handleConfigNameChange}
                value={form.configName}
              />
            </AgentFormFieldStyled>
            <AgentFormFieldStyled>
              <AgentFormLabelStyled>
                Расположение конфигурации
              </AgentFormLabelStyled>
              <AgentFormScopeStyled
                aria-label="Расположение конфигурации"
                role="group"
              >
                <AgentFormScopeButtonStyled
                  aria-pressed={form.configScope === 'global'}
                  onClick={form.handleConfigScopeGlobal}
                  type="button"
                >
                  Глобально
                </AgentFormScopeButtonStyled>
                <AgentFormScopeButtonStyled
                  aria-pressed={form.configScope === 'local'}
                  onClick={form.handleConfigScopeLocal}
                  type="button"
                >
                  Локально
                </AgentFormScopeButtonStyled>
              </AgentFormScopeStyled>
              <AgentFormHintStyled>
                {form.configScope === 'global'
                  ? 'Глобальная конфигурация использует профиль .codex в корне проекта. Она может быть только одна; агентов на ней может быть сколько угодно.'
                  : 'Локальная конфигурация хранит профиль в storage/configs и не занимает папку .codex.'}
              </AgentFormHintStyled>
              {form.configFolderError === undefined ? null : (
                <AgentFormErrorStyled role="alert">
                  {form.configFolderError}
                </AgentFormErrorStyled>
              )}
            </AgentFormFieldStyled>
            {form.schema === undefined ||
            form.editorValue === undefined ? null : (
              <AgentConfigForm
                defaults={EMPTY_CONFIG_DOCUMENT}
                disabled={form.isSavingConfig}
                formId={CONFIG_FORM_ID}
                issues={form.configIssues}
                mode={form.configFormMode}
                onChange={form.setEditorValue}
                onCancel={
                  form.configs.length > 0
                    ? form.handleCancelCreateConfig
                    : undefined
                }
                onModeChange={form.onConfigFormModeChange}
                onSubmit={form.createConfiguration}
                schema={form.schema}
                submitLabel="Создать конфигурацию"
                value={form.editorValue}
              />
            )}
            {form.configError === undefined ? null : (
              <AgentFormErrorStyled role="alert">
                {form.configError}
              </AgentFormErrorStyled>
            )}
          </>
        ) : (
          <>
            <AgentFormSectionTitleStyled>
              Конфигурация
            </AgentFormSectionTitleStyled>
            <AgentFormHintStyled>
              Одна конфигурация может использоваться несколькими агентами.
              Провайдер и модель находятся внутри конфигурации.
            </AgentFormHintStyled>
            <AgentFormConfigListStyled aria-label="Конфигурации" role="group">
              {form.configs.map((configuration) => (
                <AgentFormConfigCard
                  configuration={configuration}
                  key={configuration.id}
                  onSelect={form.handleSelectConfig}
                  selected={configuration.id === form.selectedConfigId}
                />
              ))}
            </AgentFormConfigListStyled>
            <Button onPress={form.handleStartCreateConfig} variant="ghost">
              Создать новую конфигурацию
            </Button>
          </>
        )}
      </AgentFormConfigStyled>

      {form.agentError === undefined ? null : (
        <AgentFormErrorStyled role="alert">
          {form.agentError}
        </AgentFormErrorStyled>
      )}

      {form.isCreatingConfig ? (
        <AgentFormHintStyled>
          Сначала создайте конфигурацию — после этого агента можно сохранить.
        </AgentFormHintStyled>
      ) : null}

      <AgentFormActionsStyled>
        <Button
          isDisabled={form.isSavingAgent || form.isSavingConfig}
          onPress={handleCancel}
          variant="ghost"
        >
          Отмена
        </Button>
        <Button
          form={SETTINGS_FORM_ID}
          isDisabled={isSaveDisabled}
          type="submit"
          variant="primary"
        >
          {primaryLabel}
        </Button>
      </AgentFormActionsStyled>
    </AgentFormStyled>
  )
}
