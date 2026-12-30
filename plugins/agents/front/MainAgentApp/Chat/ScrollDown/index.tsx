import { ArrowDown } from 'lucide-react'
import type React from 'react'

import { Button } from '@local-ai/ui-kit'

import type { MainAgentAppChatScrollDownProps } from '../../interfaces'
import { MainAgentAppChatScrollDownStyled } from './index.styles'

/**
 * Показывает круглую икон-кнопку со стрелкой вниз поверх переписки.
 * Нажатие не прокручивает переписку само: плавную прокрутку и возврат
 * автопрокрутки выполняет владелец окна через `onPress`.
 */
export const MainAgentAppChatScrollDown: React.FC<
  MainAgentAppChatScrollDownProps
> = ({ onPress }) => (
  <MainAgentAppChatScrollDownStyled>
    <Button
      aria-label="Прокрутить переписку вниз"
      icon={<ArrowDown aria-hidden="true" />}
      isRound
      onPress={onPress}
    />
  </MainAgentAppChatScrollDownStyled>
)
