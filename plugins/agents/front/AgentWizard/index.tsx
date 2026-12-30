import type React from 'react'
import { useCallback } from 'react'

import { Button } from '@local-ai/ui-kit'

import type { AgentConfigDocument } from '../api/contracts'
import { AgentConfigForm } from '../AgentConfigForm'
import { describeConfigFolder } from '../configFolder'
import { describeConfigSummary } from '../configSummary'
import { AgentWizardConfigCard } from './ConfigCard'
import { useAgentWizard } from './hooks/useAgentWizard'
import type { AgentWizardProps, AgentWizardStep } from './interfaces'
import {
  AgentWizardActionsStyled,
  AgentWizardConfigListStyled,
  AgentWizardErrorStyled,
  AgentWizardFieldStyled,
  AgentWizardHintStyled,
  AgentWizardInputStyled,
  AgentWizardLabelStyled,
  AgentWizardScopeButtonStyled,
  AgentWizardScopeStyled,
  AgentWizardStepItemStyled,
  AgentWizardStepsStyled,
  AgentWizardStepTitleStyled,
  AgentWizardStyled,
  AgentWizardSummaryStyled,
  AgentWizardSummaryTermStyled,
  AgentWizardSummaryValueStyled,
} from './index.styles'

/** Пустой базовый документ: быстрая форма берёт значения только из схемы. */
const EMPTY_CONFIG_DOCUMENT: AgentConfigDocument = {}

const CONFIG_FORM_ID = 'agent-wizard-config-form'
const SETTINGS_FORM_ID = 'agent-wizard-settings-form'

const STEP_LABELS: readonly {
  readonly id: AgentWizardStep
  readonly title: string
}[] = [
  { id: 'agent', title: '1. Агент' },
  { id: 'config', title: '2. Конфигурация' },
  { id: 'confirm', title: '3. Проверка' },
]

/** Проводит пользователя по шагам создания или изменения агента. */
export const AgentWizard: React.FC<AgentWizardProps> = ({
  mode,
  agent,
  defaultName,
  defaultConfigScope,
  title,
  onSaved,
  onCancel,
}) => {
  const wizard = useAgentWizard({
    mode,
    ...(agent === undefined ? {} : { agent }),
    ...(defaultName === undefined ? {} : { defaultName }),
    ...(defaultConfigScope === undefined ? {} : { defaultConfigScope }),
    onSaved,
  })

  /** Отменяет мастер без сохранения изменений. */
  const handleCancel = useCallback((): void => {
    onCancel()
  }, [onCancel])

  if (wizard.isLoading) {
    return (
      <AgentWizardStyled>
        <AgentWizardHintStyled role="status">
          Загрузка данных мастера…
        </AgentWizardHintStyled>
      </AgentWizardStyled>
    )
  }

  if (wizard.loadError !== undefined) {
    return (
      <AgentWizardStyled>
        <AgentWizardErrorStyled role="alert">
          {wizard.loadError}
        </AgentWizardErrorStyled>
        <AgentWizardActionsStyled>
          <Button onPress={wizard.reload} variant="primary">
            Повторить
          </Button>
          <Button onPress={handleCancel} variant="ghost">
            Отмена
          </Button>
        </AgentWizardActionsStyled>
      </AgentWizardStyled>
    )
  }

  const heading =
    title ?? (mode === 'edit' ? 'Редактирование агента' : 'Новый агент')

  const primaryLabel =
    wizard.step === 'confirm'
      ? mode === 'edit'
        ? 'Сохранить изменения'
        : 'Создать агента'
      : wizard.step === 'config' && wizard.isCreatingConfig
        ? 'Создать конфигурацию и продолжить'
        : 'Далее'

  const submitFormId =
    wizard.step === 'config' &&
    wizard.isCreatingConfig &&
    wizard.editorValue !== undefined
      ? CONFIG_FORM_ID
      : wizard.step === 'confirm' && wizard.settingsSchema !== undefined
        ? SETTINGS_FORM_ID
        : undefined

  const isFormSubmitting =
    (wizard.step === 'config' &&
      wizard.isCreatingConfig &&
      wizard.isSavingConfig) ||
    (wizard.step === 'confirm' && wizard.isSavingAgent)

  return (
    <AgentWizardStyled>
      <AgentWizardStepTitleStyled>{heading}</AgentWizardStepTitleStyled>
      <AgentWizardStepsStyled aria-label="Шаги мастера">
        {STEP_LABELS.map((item) => (
          <AgentWizardStepItemStyled
            data-current={item.id === wizard.step}
            key={item.id}
          >
            {item.title}
          </AgentWizardStepItemStyled>
        ))}
      </AgentWizardStepsStyled>

      {wizard.step === 'agent' ? (
        <AgentWizardFieldStyled>
          <AgentWizardLabelStyled htmlFor="agent-wizard-name">
            Имя агента
          </AgentWizardLabelStyled>
          <AgentWizardInputStyled
            disabled={wizard.isSavingAgent}
            id="agent-wizard-name"
            onChange={wizard.handleNameChange}
            value={wizard.name}
          />
          {wizard.nameError === undefined ? null : (
            <AgentWizardErrorStyled role="alert">
              {wizard.nameError}
            </AgentWizardErrorStyled>
          )}
        </AgentWizardFieldStyled>
      ) : null}

      {wizard.step === 'config' ? (
        <>
          {wizard.isCreatingConfig ? (
            <>
              <AgentWizardStepTitleStyled>
                Новая конфигурация Codex
              </AgentWizardStepTitleStyled>
              <AgentWizardHintStyled>
                Конфигурация хранит провайдера, модель и общие параметры.
                Несколько агентов могут использовать одну конфигурацию со своими
                личными настройками.
              </AgentWizardHintStyled>
              <AgentWizardFieldStyled>
                <AgentWizardLabelStyled htmlFor="agent-wizard-config-name">
                  Название конфигурации
                </AgentWizardLabelStyled>
                <AgentWizardInputStyled
                  disabled={wizard.isSavingConfig}
                  id="agent-wizard-config-name"
                  onChange={wizard.handleConfigNameChange}
                  value={wizard.configName}
                />
              </AgentWizardFieldStyled>
              <AgentWizardFieldStyled>
                <AgentWizardLabelStyled>
                  Расположение конфигурации
                </AgentWizardLabelStyled>
                <AgentWizardScopeStyled
                  aria-label="Расположение конфигурации"
                  role="group"
                >
                  <AgentWizardScopeButtonStyled
                    aria-pressed={wizard.configScope === 'global'}
                    onClick={wizard.handleConfigScopeGlobal}
                    type="button"
                  >
                    Глобально
                  </AgentWizardScopeButtonStyled>
                  <AgentWizardScopeButtonStyled
                    aria-pressed={wizard.configScope === 'local'}
                    onClick={wizard.handleConfigScopeLocal}
                    type="button"
                  >
                    Локально
                  </AgentWizardScopeButtonStyled>
                </AgentWizardScopeStyled>
                <AgentWizardHintStyled>
                  {wizard.configScope === 'global'
                    ? 'Глобальная конфигурация использует профиль .codex в корне проекта. Она может быть только одна; агентов на ней может быть сколько угодно.'
                    : 'Локальная конфигурация хранит профиль в storage/configs и не занимает папку .codex.'}
                </AgentWizardHintStyled>
                {wizard.configFolderError === undefined ? null : (
                  <AgentWizardErrorStyled role="alert">
                    {wizard.configFolderError}
                  </AgentWizardErrorStyled>
                )}
              </AgentWizardFieldStyled>
              {wizard.schema !== undefined &&
              wizard.editorValue !== undefined ? (
                <AgentConfigForm
                  defaults={EMPTY_CONFIG_DOCUMENT}
                  disabled={wizard.isSavingConfig}
                  formId={CONFIG_FORM_ID}
                  issues={wizard.configIssues}
                  mode={wizard.configFormMode}
                  onChange={wizard.setEditorValue}
                  onModeChange={wizard.onConfigFormModeChange}
                  onSubmit={wizard.createConfiguration}
                  schema={wizard.schema}
                  showSubmitAction={false}
                  value={wizard.editorValue}
                />
              ) : null}
              {wizard.configError === undefined ? null : (
                <AgentWizardErrorStyled role="alert">
                  {wizard.configError}
                </AgentWizardErrorStyled>
              )}
              {wizard.configs.length > 0 ? (
                <Button
                  onPress={wizard.handleCancelCreateConfig}
                  variant="ghost"
                >
                  Вернуться к существующим конфигурациям
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <AgentWizardStepTitleStyled>
                Выберите конфигурацию
              </AgentWizardStepTitleStyled>
              <AgentWizardHintStyled>
                Одна конфигурация может использоваться несколькими агентами.
                Провайдер и модель находятся внутри конфигурации.
              </AgentWizardHintStyled>
              <AgentWizardConfigListStyled
                role="group"
                aria-label="Конфигурации"
              >
                {wizard.configs.map((configuration) => (
                  <AgentWizardConfigCard
                    configuration={configuration}
                    key={configuration.id}
                    onSelect={wizard.handleSelectConfig}
                    selected={configuration.id === wizard.selectedConfigId}
                  />
                ))}
              </AgentWizardConfigListStyled>
              <Button onPress={wizard.handleStartCreateConfig} variant="ghost">
                Создать новую конфигурацию
              </Button>
              {wizard.agentError === undefined ? null : (
                <AgentWizardErrorStyled role="alert">
                  {wizard.agentError}
                </AgentWizardErrorStyled>
              )}
            </>
          )}
        </>
      ) : null}

      {wizard.step === 'confirm' ? (
        <>
          <AgentWizardStepTitleStyled>
            Проверьте настройки
          </AgentWizardStepTitleStyled>
          <AgentWizardSummaryStyled>
            <AgentWizardSummaryTermStyled>Агент</AgentWizardSummaryTermStyled>
            <AgentWizardSummaryValueStyled>
              {wizard.name.trim()}
            </AgentWizardSummaryValueStyled>
            <AgentWizardSummaryTermStyled>
              Конфигурация
            </AgentWizardSummaryTermStyled>
            <AgentWizardSummaryValueStyled>
              {wizard.selectedConfig?.name ?? 'Без конфигурации'}
            </AgentWizardSummaryValueStyled>
            <AgentWizardSummaryTermStyled>
              Расположение конфигурации
            </AgentWizardSummaryTermStyled>
            <AgentWizardSummaryValueStyled>
              {wizard.selectedConfig === undefined
                ? '—'
                : describeConfigFolder(wizard.selectedConfig.folder)}
            </AgentWizardSummaryValueStyled>
            <AgentWizardSummaryTermStyled>
              Провайдер и модель
            </AgentWizardSummaryTermStyled>
            <AgentWizardSummaryValueStyled>
              {wizard.selectedConfig === undefined
                ? '—'
                : describeConfigSummary(wizard.selectedConfig.config)}
            </AgentWizardSummaryValueStyled>
          </AgentWizardSummaryStyled>
          {wizard.settingsSchema === undefined ? null : (
            <AgentWizardFieldStyled>
              <AgentWizardStepTitleStyled>
                Индивидуальные настройки агента
              </AgentWizardStepTitleStyled>
              <AgentWizardHintStyled>
                Необязательно. Пустое поле наследует значение выбранной
                конфигурации; заданное значение переопределяет конфигурацию и
                отправляется агенту в запросе.
              </AgentWizardHintStyled>
              <AgentConfigForm
                allowProviderCreate={false}
                defaults={wizard.selectedConfig?.config}
                defaultsLabel="Наследуется"
                disabled={wizard.isSavingAgent}
                formId={SETTINGS_FORM_ID}
                mode={wizard.settingsFormMode}
                onChange={wizard.setSettingsEditorValue}
                onModeChange={wizard.onSettingsFormModeChange}
                onSubmit={wizard.saveAgent}
                schema={wizard.settingsSchema}
                showSubmitAction={false}
                value={wizard.settingsEditorValue}
              />
            </AgentWizardFieldStyled>
          )}
          {wizard.agentError === undefined ? null : (
            <AgentWizardErrorStyled role="alert">
              {wizard.agentError}
            </AgentWizardErrorStyled>
          )}
        </>
      ) : null}

      <AgentWizardActionsStyled>
        <div>
          {wizard.step === 'agent' ? (
            <Button
              isDisabled={wizard.isSavingAgent}
              onPress={handleCancel}
              variant="ghost"
            >
              Отмена
            </Button>
          ) : (
            <Button
              isDisabled={wizard.isSavingConfig || wizard.isSavingAgent}
              onPress={wizard.handleBack}
              variant="ghost"
            >
              Назад
            </Button>
          )}
        </div>
        {submitFormId === undefined ? (
          <Button
            isDisabled={wizard.isSavingConfig || wizard.isSavingAgent}
            onPress={wizard.handleNext}
            variant="primary"
          >
            {primaryLabel}
          </Button>
        ) : (
          <Button
            form={submitFormId}
            isDisabled={isFormSubmitting || wizard.isSavingAgent}
            type="submit"
            variant="primary"
          >
            {primaryLabel}
          </Button>
        )}
      </AgentWizardActionsStyled>
    </AgentWizardStyled>
  )
}
