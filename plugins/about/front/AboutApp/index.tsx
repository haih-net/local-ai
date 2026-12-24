import { Sparkles } from 'lucide-react'
import type React from 'react'

import {
  AboutAppBrandMarkStyled,
  AboutAppFoundationNoteStyled,
  AboutAppLeadStyled,
  AboutAppStyled,
  AboutAppTitleStyled,
} from './index.styles'

/** Отображает сведения о Local AI и назначении локальной среды. */
export const AboutApp: React.FC = () => (
  <AboutAppStyled>
    <AboutAppBrandMarkStyled aria-hidden="true">
      <Sparkles />
    </AboutAppBrandMarkStyled>
    <AboutAppTitleStyled>Local AI</AboutAppTitleStyled>
    <AboutAppLeadStyled>
      Локальная среда для работы с ИИ-агентами. Это основа её рабочего
      пространства: приложения открываются в окнах, а запущенные задачи остаются
      под руками на нижней панели.
    </AboutAppLeadStyled>
    <AboutAppFoundationNoteStyled>
      Ядро остаётся работоспособным при сбое плагина, а обновление расширений не
      требует перезапуска интерфейса.
    </AboutAppFoundationNoteStyled>
  </AboutAppStyled>
)
