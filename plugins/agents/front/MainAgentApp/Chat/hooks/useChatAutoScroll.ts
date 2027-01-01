import { useCallback, useEffect, useReducer, useRef } from 'react'

import type {
  ChatAutoScrollController,
  ChatAutoScrollOptions,
} from '../../interfaces'
import { chatScrollReducer, initialChatScrollState } from './chatScrollReducer'

/** Допуск в пикселях, при котором прокрутка считается стоящей до конца. */
const BOTTOM_TOLERANCE_PX = 1

/** Длительность плавной прокрутки переписки вниз по кнопке. */
const SCROLL_DURATION_MS = 300

/** Положение переписки: прокручена ли до конца и есть ли что прокручивать. */
interface ScrollPosition {
  readonly atBottom: boolean
  readonly hasScroll: boolean
}

/**
 * Снимает положение прокрутки одним замером геометрии.
 * Чтение размеров элемента синхронизирует layout, поэтому несколько
 * независимых проверок подряд дороже одного общего замера.
 */
const readScrollPosition = (container: HTMLElement): ScrollPosition => {
  const scrollHeight = container.scrollHeight
  const visibleHeight = container.clientHeight
  const bottomGap = scrollHeight - visibleHeight

  return {
    atBottom: bottomGap - container.scrollTop <= BOTTOM_TOLERANCE_PX,
    hasScroll: bottomGap > BOTTOM_TOLERANCE_PX,
  }
}

/** Сглаживает прогресс плавной прокрутки: разгон в начале, торможение в конце. */
const easeInOutCubic = (progress: number): number =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2

/**
 * Плавно прокручивает зону переписки вниз за заданное время и сообщает о завершении.
 * Возвращает функцию отмены анимации; при отмене колбэк завершения не вызывается.
 */
const scrollDownSmoothly = (
  container: HTMLElement,
  durationMs: number,
  onFinish: () => void,
): (() => void) => {
  const startTop = container.scrollTop
  let startTime: number | undefined
  let frame = 0

  /** Пересчитывает положение прокрутки на кадре анимации и завершает её на последнем кадре. */
  const step = (now: number): void => {
    startTime ??= now
    const progress = Math.min(1, (now - startTime) / durationMs)
    const targetTop = container.scrollHeight - container.clientHeight

    container.scrollTop =
      startTop + (targetTop - startTop) * easeInOutCubic(progress)

    if (progress < 1) {
      frame = requestAnimationFrame(step)
      return
    }

    container.scrollTop = targetTop
    onFinish()
  }

  frame = requestAnimationFrame(step)

  return () => {
    cancelAnimationFrame(frame)
  }
}

/**
 * Связывает прокручиваемую зону переписки с моделью автопрокрутки.
 * Пока автопрокрутка включена и мышь не над зоной прокрутки, новые сообщения
 * прокручивают переписку вниз. Наведение мыши и прокрутка вверх останавливают
 * следование: после ухода мыши без прокрутки оно возобновляется, а после
 * прокрутки — только на достижении конца переписки (вручную или кнопкой).
 * Сценарии и ивенты описаны в `chatScrollReducer`.
 */
export const useChatAutoScroll = ({
  content,
  resetKey,
}: ChatAutoScrollOptions): ChatAutoScrollController => {
  const containerRef = useRef<HTMLDivElement>(null)
  const cancelScrollRef = useRef<(() => void) | undefined>(undefined)
  const [state, dispatch] = useReducer(
    chatScrollReducer,
    initialChatScrollState,
  )

  const isFollowing = state.autoScroll && !state.pointerInside

  /** Ставит переписку в самый низ и сообщает модели новое положение прокрутки. */
  const jumpToBottom = useCallback((): void => {
    const container = containerRef.current

    if (container === null) {
      return
    }

    container.scrollTop = container.scrollHeight
    dispatch({
      type: 'measure',
      atBottom: true,
      hasScroll: readScrollPosition(container).hasScroll,
    })
  }, [])

  /** Сообщает модели текущее положение прокрутки без признака действия пользователя. */
  const measurePosition = useCallback((): void => {
    const container = containerRef.current

    if (container === null) {
      return
    }

    dispatch({
      type: 'measure',
      ...readScrollPosition(container),
    })
  }, [])

  useEffect(() => {
    dispatch({ type: 'reset' })
  }, [resetKey])

  useEffect(() => {
    if (isFollowing) {
      jumpToBottom()
      return
    }

    measurePosition()
  }, [content, isFollowing, jumpToBottom, measurePosition])

  useEffect(
    () => () => {
      cancelScrollRef.current?.()
      cancelScrollRef.current = undefined
    },
    [],
  )

  /** Передаёт модели ручную прокрутку переписки, кроме кадров своей анимации. */
  const handleScroll = useCallback((): void => {
    const container = containerRef.current

    if (container === null || cancelScrollRef.current !== undefined) {
      return
    }

    dispatch({
      type: 'userScroll',
      ...readScrollPosition(container),
    })
  }, [])

  /** Сообщает модели, что мышь наведена на зону прокрутки переписки. */
  const handleMouseEnter = useCallback((): void => {
    dispatch({ type: 'pointerEnter' })
  }, [])

  /** Сообщает модели, что мышь ушла из зоны прокрутки переписки. */
  const handleMouseLeave = useCallback((): void => {
    dispatch({ type: 'pointerLeave' })
  }, [])

  /** Плавно прокручивает переписку вниз за 0.3 с и возвращает автопрокрутку. */
  const scrollToBottom = useCallback((): void => {
    const container = containerRef.current

    if (container === null) {
      return
    }

    cancelScrollRef.current?.()
    cancelScrollRef.current = scrollDownSmoothly(
      container,
      SCROLL_DURATION_MS,
      () => {
        cancelScrollRef.current = undefined
        dispatch({
          type: 'userScroll',
          atBottom: true,
          hasScroll: readScrollPosition(container).hasScroll,
        })
      },
    )
  }, [])

  return {
    containerRef,
    isAwayFromBottom: state.hasScroll && !state.atBottom,
    isFollowing,
    handleScroll,
    handleMouseEnter,
    handleMouseLeave,
    scrollToBottom,
  }
}
