# Картинки: хранение, раздача и ресайз

Сгенерированные картинки лежат в `storage/images/generated/<год>/<месяц>/<день>/<имя>.<ext>`. В Markdown и ответах агентов используется публичный адрес `/images/generated/Г/М/Д/имя.png` — он же путь относительно каталога генераций.

## Сервер

- `core/server/images/createImagesMiddleware.ts` подключён в `core/server/createCoreServer.ts` на `/images` и обслуживает только `GET`/`HEAD`.
- `/images/generated/<путь>` отдаёт оригинал, `/images/resized/<размер>/<путь>` — уменьшенную копию. Выход за пределы `storage/images/generated` и чужие адреса дают 404 (`resolveGeneratedImagePath.ts`).
- Размеры (`resizeStoredImage.ts`): `thumb` 160, `small` 320, `middle` 800, `big` 1600, `origin` без изменения. Уменьшение — вписыванием с сохранением пропорций и без увеличения; копии кодируются в WebP q82, потому что 800 px в WebP — десятки килобайт против мегабайта PNG. SVG и GIF не пересобираются и отдаются как есть.
- Копии считаются на лету на `sharp` и на диске не кешируются; ответ получает `Cache-Control: public, max-age=86400`.

## Интерфейс

- `plugins/ui-kit/front/helpers/getResizedImagePath.ts` (экспорт из ui-kit): `getResizedImagePath(path, size = 'middle')` превращает `/images/generated/...` или абсолютный путь в `storage/images/generated` в `/images/resized/<размер>/...`; внешние ссылки и `data:` не меняет.
- `Markdown` в ui-kit рендерит `img` через эту функцию: по умолчанию `middle`, размер задаётся в адресе (`?size=big`), картинка грузится с `loading="lazy"`.

## Границы

- Кеша копий на диске нет: каждая копия пересчитывается на запрос.
- Картинки не удаляются и не версионируются: имя файла не содержит хеша содержимого, поэтому при перезаписи файла браузер может держать старую копию до суток.
