import { CircleHelp } from 'lucide-react'
import type React from 'react'

import { Checkbox, Popover } from '@local-ai/ui-kit'

import type { MainAgentAppChatDebugRequestsProps } from './interfaces'
import {
  MainAgentAppChatDebugRequestsHelpCodeStyled,
  MainAgentAppChatDebugRequestsHelpSectionStyled,
  MainAgentAppChatDebugRequestsHelpStyled,
  MainAgentAppChatDebugRequestsHelpTextStyled,
  MainAgentAppChatDebugRequestsHelpTitleStyled,
  MainAgentAppChatDebugRequestsStyled,
} from './index.styles'

/** Показывает флажок «Отладка запросов» с подсказкой о записи полных запросов к модели. */
export const MainAgentAppChatDebugRequests: React.FC<
  MainAgentAppChatDebugRequestsProps
> = ({ enabled, onToggle }) => (
  <MainAgentAppChatDebugRequestsStyled>
    <Checkbox isSelected={enabled} onChange={onToggle}>
      Отладка запросов
    </Checkbox>
    <Popover
      label="Подсказка об отладке запросов"
      trigger={<CircleHelp aria-hidden="true" />}
    >
      <MainAgentAppChatDebugRequestsHelpStyled>
        <MainAgentAppChatDebugRequestsHelpSectionStyled>
          <MainAgentAppChatDebugRequestsHelpTitleStyled>
            Что включает
          </MainAgentAppChatDebugRequestsHelpTitleStyled>
          <MainAgentAppChatDebugRequestsHelpTextStyled>
            Запись полного запроса, ушедшего к модели: базовые инструкции,
            AGENTS.md, скилы, история, tools и параметры запроса.
          </MainAgentAppChatDebugRequestsHelpTextStyled>
        </MainAgentAppChatDebugRequestsHelpSectionStyled>
        <MainAgentAppChatDebugRequestsHelpSectionStyled>
          <MainAgentAppChatDebugRequestsHelpTitleStyled>
            Когда действует
          </MainAgentAppChatDebugRequestsHelpTitleStyled>
          <MainAgentAppChatDebugRequestsHelpTextStyled>
            На ходы, пока включена галочка; для нового диалога — с первого
            сообщения. Состояние не сохраняется и живёт в окне диалога: после
            перезагрузки или закрытия окна галочка выключена.
          </MainAgentAppChatDebugRequestsHelpTextStyled>
        </MainAgentAppChatDebugRequestsHelpSectionStyled>
        <MainAgentAppChatDebugRequestsHelpSectionStyled>
          <MainAgentAppChatDebugRequestsHelpTitleStyled>
            Что пишется на диск
          </MainAgentAppChatDebugRequestsHelpTitleStyled>
          <MainAgentAppChatDebugRequestsHelpTextStyled>
            В{' '}
            <MainAgentAppChatDebugRequestsHelpCodeStyled>
              {'<CODEX_HOME агента>/rollout-traces'}
            </MainAgentAppChatDebugRequestsHelpCodeStyled>{' '}
            — бандл на каждый ход: полный текст запроса, ответа и выводов
            инструментов.
          </MainAgentAppChatDebugRequestsHelpTextStyled>
        </MainAgentAppChatDebugRequestsHelpSectionStyled>
        <MainAgentAppChatDebugRequestsHelpSectionStyled>
          <MainAgentAppChatDebugRequestsHelpTitleStyled>
            Приватность
          </MainAgentAppChatDebugRequestsHelpTitleStyled>
          <MainAgentAppChatDebugRequestsHelpTextStyled>
            На диске остаются полные тексты, включая приватные данные из
            контекста. Бандлы хранятся ограниченное время (ретеншн); снятие
            галочки уже записанные бандлы не удаляет.
          </MainAgentAppChatDebugRequestsHelpTextStyled>
        </MainAgentAppChatDebugRequestsHelpSectionStyled>
      </MainAgentAppChatDebugRequestsHelpStyled>
    </Popover>
  </MainAgentAppChatDebugRequestsStyled>
)
