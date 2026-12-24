import type React from 'react'

import {
  CoreSkeletonStyled,
  CoreSkeletonTaskbarStyled,
  CoreSkeletonWindowStyled,
} from './index.styles'

/** Показывает общий скелетон, пока ядро загружает и активирует интерфейсные модули. */
export const CoreSkeleton: React.FC = () => (
  <CoreSkeletonStyled role="status" aria-label="Загрузка интерфейса">
    <CoreSkeletonWindowStyled aria-hidden="true" />
    <CoreSkeletonTaskbarStyled aria-hidden="true" />
  </CoreSkeletonStyled>
)
