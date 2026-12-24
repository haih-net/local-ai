import type React from 'react'
import { Component } from 'react'

import type { PluginErrorBoundaryProps } from '../../contracts/front'

interface PluginErrorBoundaryState {
  readonly error?: Error
  readonly resetKey?: string
}

/** Локализует ошибку рендера плагина, не позволяя ей разрушить дерево ядра. */
export class PluginErrorBoundary extends Component<
  PluginErrorBoundaryProps,
  PluginErrorBoundaryState
> {
  state: PluginErrorBoundaryState = {}

  /** Сбрасывает перехваченную ошибку при обновлении конкретного плагина. */
  static getDerivedStateFromProps(
    props: PluginErrorBoundaryProps,
    state: PluginErrorBoundaryState,
  ): PluginErrorBoundaryState | null {
    if (props.resetKey === undefined || state.resetKey === props.resetKey) {
      return null
    }

    if (
      state.error !== undefined &&
      state.resetKey !== undefined &&
      state.resetKey !== props.resetKey
    ) {
      return { resetKey: props.resetKey }
    }

    return state.resetKey === undefined ? { resetKey: props.resetKey } : null
  }

  /** Сохраняет ошибку для безопасного резервного представления. */
  static getDerivedStateFromError(error: Error): PluginErrorBoundaryState {
    return { error }
  }

  /** Сообщает об ошибке рендера владельцу границы для диагностики. */
  componentDidCatch(error: Error): void {
    this.props.onError?.(error)
  }

  /** Показывает резервный интерфейс вместо упавшей части плагина. */
  render(): React.ReactNode {
    const { error } = this.state

    if (error === undefined) {
      return this.props.children
    }

    const { fallback } = this.props
    return typeof fallback === 'function' ? fallback(error) : fallback
  }
}
