import type React from 'react'

import {
  CoreSkeletonDockStyled,
  CoreSkeletonStyled,
  CoreSkeletonTopPanelStyled,
  CoreSkeletonWindowStyled,
} from './index.styles'

/** Показывает общий скелетон, пока ядро загружает и активирует интерфейсные модули. */
export const CoreSkeleton: React.FC = () => (
  <CoreSkeletonStyled role="status" aria-label="Загрузка интерфейса">
    <CoreSkeletonTopPanelStyled aria-hidden="true" />
    <CoreSkeletonDockStyled aria-hidden="true" />
    <CoreSkeletonWindowStyled aria-hidden="true" />
  </CoreSkeletonStyled>
)
