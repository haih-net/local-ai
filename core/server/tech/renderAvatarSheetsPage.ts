import type { AvatarSheetEntry } from './interfaces'

/** Экранирует текст для вставки в HTML. */
const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** Размер клетки предпросмотра на странице, во сколько раз крупнее кадра. */
const PREVIEW_SCALE = 3

/** Карточка одного листа: холст-плеер, полоса кадров и подпись. */
const renderCard = (entry: AvatarSheetEntry): string => {
  const size = PREVIEW_SCALE * Math.max(entry.frameWidth, entry.frameHeight)
  const price =
    entry.costRub === null ? 'цена не записана' : `${entry.costRub} ₽`

  return `    <article class="card">
      <header>
        <h2>${escapeHtml(entry.name)} <span class="clip">${escapeHtml(entry.clip)}</span></h2>
        <p class="meta">${entry.frames} кадров · ${entry.frameWidth}×${entry.frameHeight} px · ${entry.fps} fps · ${escapeHtml(entry.model)} · ${escapeHtml(price)}</p>
      </header>
      <canvas class="player" data-sheet="${escapeHtml(entry.sheet)}" data-frames="${entry.frames}" data-frame-width="${entry.frameWidth}" data-frame-height="${entry.frameHeight}" data-fps="${entry.fps}" width="${size}" height="${size}" title="клик — пауза"></canvas>
      <a class="strip" href="${escapeHtml(entry.sheet)}" target="_blank" rel="noreferrer"><img src="${escapeHtml(entry.sheet)}" alt="полоса кадров ${escapeHtml(entry.name)} ${escapeHtml(entry.clip)}"></a>
    </article>`
}

/** Страница технического раздела: предпросмотр спрайт-листов аватаров. */
export const renderAvatarSheetsPage = (
  entries: readonly AvatarSheetEntry[],
): string => {
  const cards = entries.map(renderCard).join('\n')
  const body =
    entries.length === 0
      ? `    <p class="empty">Спрайт-листов пока нет. Соберите первый:
      <code>node .codex/skills/pixel-avatar/scripts/sheet.mjs --from storage/images/generated/avatars/&lt;id&gt;.png --clip walk</code></p>`
      : cards

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Технический раздел · спрайт-листы аватаров</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; padding: 24px; background: #14121c; color: #e8e6f0; font: 14px/1.45 system-ui, sans-serif; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    .lead { margin: 0 0 20px; color: #9d9ab0; }
    .grid { display: flex; flex-wrap: wrap; gap: 16px; }
    .card { padding: 14px; border: 1px solid #2c2940; border-radius: 10px; background: #1b1926; }
    .card header { margin-bottom: 10px; }
    h2 { margin: 0; font-size: 15px; }
    .clip { margin-left: 6px; padding: 1px 6px; border-radius: 5px; background: #2f2a48; color: #b9a7ff; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
    .meta { margin: 4px 0 0; color: #8c88a3; font-size: 12px; }
    .player { display: block; image-rendering: pixelated; border-radius: 8px; background: #262336; cursor: pointer; }
    .strip { display: block; margin-top: 10px; }
    .strip img { display: block; max-width: 100%; image-rendering: pixelated; border-radius: 6px; background: #262336; }
    .empty { max-width: 720px; color: #9d9ab0; }
    code { padding: 2px 6px; border-radius: 5px; background: #262336; color: #d6cffa; }
  </style>
</head>
<body>
  <h1>Технический раздел · спрайт-листы аватаров</h1>
  <p class="lead">Кадровая анимация: клик по холсту — пауза, клик по полосе — PNG целиком. Данные — <code>storage/images/generated/avatars/sheets/index.json</code>.</p>
  <div class="grid">
${body}
  </div>
  <script>
    for (const canvas of document.querySelectorAll('canvas.player')) {
      const ctx = canvas.getContext('2d')
      const frames = Number(canvas.dataset.frames)
      const frameWidth = Number(canvas.dataset.frameWidth)
      const frameHeight = Number(canvas.dataset.frameHeight)
      const fps = Number(canvas.dataset.fps)
      const image = new Image()
      let frame = 0
      let playing = true
      let last = 0

      ctx.imageSmoothingEnabled = false
      image.addEventListener('load', () => {
        const draw = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.drawImage(image, frame * frameWidth, 0, frameWidth, frameHeight, 0, 0, canvas.width, canvas.height)
        }
        const tick = (time) => {
          if (playing && time - last >= 1000 / fps) {
            frame = (frame + 1) % frames
            last = time
            draw()
          }
          requestAnimationFrame(tick)
        }
        draw()
        requestAnimationFrame(tick)
      })
      canvas.addEventListener('click', () => {
        playing = !playing
      })
      image.src = canvas.dataset.sheet
    }
  </script>
</body>
</html>
`
}
