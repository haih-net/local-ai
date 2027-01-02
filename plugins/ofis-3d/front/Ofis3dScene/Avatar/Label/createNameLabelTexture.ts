import { CanvasTexture, SRGBColorSpace } from 'three'

import { OFIS3D_PALETTE } from '../../../palette'
import type { Ofis3dNameLabelTextureParams } from './interfaces'

/** Высота полотна подписи в одну строку: от неё считается масштаб спрайта. */
export const OFIS3D_LABEL_CANVAS_HEIGHT = 64

/** Минимальная и максимальная ширина полотна: плашка не шире места соседа. */
export const OFIS3D_LABEL_CANVAS_MIN_WIDTH = 96
export const OFIS3D_LABEL_CANVAS_MAX_WIDTH = 168

/** Высота строки и поля полотна подписи в пикселях. */
const LABEL_LINE_HEIGHT_PX = 40
const LABEL_PADDING_X_PX = 12
const LABEL_PADDING_Y_PX = 10
const LABEL_RADIUS_PX = 14

/** Шрифт подписи: длинные имена переносятся на вторую строку или ужимаются. */
const LABEL_FONT_FAMILY = '"Segoe UI", system-ui, sans-serif'
const LABEL_FONT_MAX_PX = 28
const LABEL_FONT_MIN_PX = 14

/** Прозрачность плашки: под ней просвечивает сцена, текст остаётся читаемым. */
const LABEL_BACKGROUND_ALPHA = 0.86

/** Ограничивает ширину полотна допустимым диапазоном. */
const clampCanvasWidth = (width: number): number =>
  Math.min(
    OFIS3D_LABEL_CANVAS_MAX_WIDTH,
    Math.max(OFIS3D_LABEL_CANVAS_MIN_WIDTH, Math.ceil(width)),
  )

/** Ставит шрифт подписи заданного размера и возвращает его описание. */
const applyFont = (
  context: CanvasRenderingContext2D,
  fontPx: number,
): string => {
  const font = `600 ${fontPx}px ${LABEL_FONT_FAMILY}`

  context.font = font

  return font
}

/** Измеряет ширину строки подписи выбранным шрифтом. */
const measureLine = (
  context: CanvasRenderingContext2D,
  text: string,
  fontPx: number,
): number => {
  applyFont(context, fontPx)

  return context.measureText(text).width
}

/**
 * Разбивает имя на строки, чтобы подпись не растягивалась шире места соседа:
 * одна строка, если влезает, иначе две по пробелу или дефису.
 */
const splitNameLines = (
  context: CanvasRenderingContext2D,
  name: string,
  maxTextWidth: number,
  fontPx: number,
): readonly string[] | null => {
  if (measureLine(context, name, fontPx) <= maxTextWidth) {
    return [name]
  }

  let best: readonly string[] | null = null
  let bestWidth = Infinity

  for (let index = 1; index < name.length - 1; index += 1) {
    const char = name[index]

    if (char !== ' ' && char !== '-') {
      continue
    }

    const left = (
      char === '-' ? name.slice(0, index + 1) : name.slice(0, index)
    ).trim()

    const right = name.slice(index + 1).trim()

    if (left.length === 0 || right.length === 0) {
      continue
    }

    const width = Math.max(
      measureLine(context, left, fontPx),
      measureLine(context, right, fontPx),
    )

    if (width <= maxTextWidth && width < bestWidth) {
      best = [left, right]
      bestWidth = width
    }
  }

  return best
}

/** Подбирает шрифт и разбиение имени на строки под ширину плашки. */
const fitNameLines = (
  context: CanvasRenderingContext2D,
  name: string,
  maxTextWidth: number,
): { readonly lines: readonly string[]; readonly fontPx: number } => {
  for (let fontPx = LABEL_FONT_MAX_PX; fontPx >= 24; fontPx -= 2) {
    const lines = splitNameLines(context, name, maxTextWidth, fontPx)

    if (lines !== null) {
      return { lines, fontPx }
    }
  }

  const measured = measureLine(context, name, LABEL_FONT_MAX_PX)
  const fontPx =
    measured > maxTextWidth && measured > 0
      ? Math.max(
          LABEL_FONT_MIN_PX,
          Math.floor((LABEL_FONT_MAX_PX * maxTextWidth) / measured),
        )
      : LABEL_FONT_MAX_PX

  return { lines: [name], fontPx }
}

/**
 * Рисует подпись имени агента на canvas и отдаёт её текстурой для спрайта.
 * Ширина полотна подстраивается под длину имени, а длинные имена
 * переносятся на две строки — подписи соседей в плотной расстановке не
 * перекрываются. Возвращает `null`, если двумерный контекст недоступен
 * (например, в jsdom без canvas): подпись тогда не рисуется, аватар
 * показывает модель.
 */
export const createOfis3dNameLabelTexture = ({
  name,
  selected = false,
}: Ofis3dNameLabelTextureParams): CanvasTexture | null => {
  if (typeof document === 'undefined') {
    return null
  }

  const canvas = document.createElement('canvas')

  canvas.height = OFIS3D_LABEL_CANVAS_HEIGHT

  const context = canvas.getContext('2d')

  if (context === null) {
    return null
  }

  const maxTextWidth = OFIS3D_LABEL_CANVAS_MAX_WIDTH - LABEL_PADDING_X_PX * 2
  const { lines, fontPx } = fitNameLines(context, name, maxTextWidth)
  const textWidth = Math.max(
    ...lines.map((line) => measureLine(context, line, fontPx)),
  )

  canvas.width = clampCanvasWidth(textWidth + LABEL_PADDING_X_PX * 2)
  canvas.height =
    lines.length === 1
      ? OFIS3D_LABEL_CANVAS_HEIGHT
      : lines.length * LABEL_LINE_HEIGHT_PX + LABEL_PADDING_Y_PX * 2

  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = selected
    ? OFIS3D_PALETTE.labelBackgroundSelected
    : OFIS3D_PALETTE.labelBackground
  context.globalAlpha = LABEL_BACKGROUND_ALPHA

  if (typeof context.roundRect === 'function') {
    context.beginPath()
    context.roundRect(0, 0, canvas.width, canvas.height, LABEL_RADIUS_PX)
    context.fill()
  } else {
    context.fillRect(0, 0, canvas.width, canvas.height)
  }

  context.globalAlpha = 1

  applyFont(context, fontPx)
  context.fillStyle = OFIS3D_PALETTE.labelText
  context.textAlign = 'center'
  context.textBaseline = 'middle'

  for (const [index, line] of lines.entries()) {
    const y =
      lines.length === 1
        ? canvas.height / 2
        : LABEL_PADDING_Y_PX + LABEL_LINE_HEIGHT_PX * (index + 0.5)

    context.fillText(
      line,
      canvas.width / 2,
      y,
      canvas.width - LABEL_PADDING_X_PX * 2,
    )
  }

  const texture = new CanvasTexture(canvas)

  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true

  return texture
}
