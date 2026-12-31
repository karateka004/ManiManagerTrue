---
paths:
  - "promo/**"
  - "worker/src/channel.ts"
  - "worker/src/promo.ts"
---
# Ролики, предпросмотр бота, канал

- **Промо-ролики** (`promo/`): сцена `bot-update.html` с часами `renderAt(t)` (раскладки `land` 960×540,
  `square`, `story` 1080×1920; цвет у каждого эпизода), ответы бота — настоящим кодом (`replies.mjs` →
  `replies.js`), звук — синтез `sound.mjs` по `window.SOUNDS`, `render.cjs --jobs 4` (Chromium + ffmpeg)
  → `promo/out/` (не в git).
  Ролик для TikTok (1080×1920): `node promo/capture-tiktok.cjs` (данные в €, рейтинг — выдуманные игроки,
  ответ воркера подменён) → `node promo/render.cjs story gta --scene tiktok --jobs 4` (`tiktok.html`: крючок на
  весь экран, телефон, субтитры по отметкам съёмки, финал; поля TikTok: сверху ~150, снизу ~320, справа ~140 px).
  Второй (21.11.2026, «кофе — это же мелочь»): `node --import ./worker/scripts/ts-resolve.mjs promo/replies-coffee.mjs`
  (ответы бота на три фразы — настоящим `bot.ts`, → `replies-coffee.js`) → `node promo/capture-coffee.cjs` (данные в € с
  1 января, утро, Аналитика за год, карточка «Кафе»; числа подсказки и карточки — в `timeline.facts`) →
  `node promo/render.cjs story coffee --scene tiktok-coffee --jobs 4` (`tiktok-coffee.html`: чат с ботом в стиле Telegram,
  кнопка меню «Кошель» открывает приложение, развязка «305 чашек = 1.288 €» — числа подписей из стора съёмки).
  Готовые файлы — `promo/media/`; `worker/src/promo.ts` шлёт их владельцу один раз после выката
  (крон `*/5`, метка `promo:sent` = `PROMO_ID`) и по `/promo`; адрес закреплён за коммитом файлов.
- **«Предпросмотр» в профиле бота** (сетка карточек и ролик, наборы «Основной» = ru и English): в Bot API его нет — меняет только аккаунт
  владельца (телефон или Telegram Desktop: профиль бота → «Предпросмотр»; веб только показывает). Материалы 1080×1920: `npx vite preview --port 4180` →
  `node promo/capture-previews.cjs` + `node --import ./worker/scripts/ts-resolve.mjs promo/replies-preview.mjs` → `node promo/render-previews.cjs`
  (→ `promo/media/preview-ru|en/`), ролик — `node promo/capture-analytics.cjs --preview ru add race orbs story` → `node promo/render-post.cjs preview-ru`.
  Сетка на телефоне показывает середину (294…1626 по высоте) — заголовок держать в ней. Данные — `promo/preview-seed.js` ($, ноябрь: без новогоднего вида).
  Поставлены 31.12.2026: по 9 карточек в ru и en, первая (`01-first.jpg`) — кадр из ролика. Новая карточка встаёт первой — грузить с последней.
  Ролика в профиле нет: немой сервер отклоняет (`MEDIA_VIDEO_STORY_MISSING`), со звуком (`node promo/finish-preview.mjs ru en`) Telegram Desktop
  падает до отправки (пробовали AAC стерео/моно, MP3, H.264/HEVC, звук короче картинки). С телефона не пробовали. Ролики со звуком владельцу шлёт бот (`promo.ts`, `PROMO_ID` 3.2-preview, `/promo`).
- **Канал обновлений** (`channel.ts`, @koshel_update — бот в нём админ): самые крупные обновления —
  ролик с настоящим приложением + подпись (HTML: жирный заголовок, абзацы, жирные вводные). `/post` у
  владельца → предпросмотр поста как в канале с «Опубликовать в канал» (`n:<id>`); публикация один раз
  (`channel:<id>` = id сообщения), ролик в канал — тем же `file_id`. Кнопка «Открыть Кошель» —
  `?startapp=channel` (источник в аналитике). Новый пост — новый `POST.id`, файл и коммит ролика.
  Аватарки (`promo/avatar.html` → `node promo/avatar.cjs`, JPG 640): светлая — боту, тёмная — каналу;
  поставлены разово 23.10.2026 (`setMyProfilePhoto`/`setChatPhoto`; функции из `tg.ts` убраны 05.12.2026 — нужны снова, верни из git). «Выложи сам» —
  `launchOnce`: пост `POST` разово по крону (метка `channel:launch` = `LAUNCH_ID`), итог владельцу.
  Ролик со звуком — `kind: 'video'`, немой как гиф — `'animation'`. В канале: 2.11 (новая Аналитика), 2.7.1 (№4),
  2.7 (тизер Кошель+).
  Задание «подпишись» в приложении ведёт по именной ссылке «Кошель — задание» (`ensureAppLink`, крон, KV
  `channel:applink`; вступивших по ней Telegram показывает в канале → «Пригласительные ссылки»). `/check-sub`
  проверяет канал обновлений только при идущем задании (`fan`) и ведёт воронку `fan:<id>` (saw → click → joined; self — сам, без кнопки; had — уже был; срок 90 дн.) — блок «Канал
  обновлений» в админке, вкладка «Продукт».
  Ролик: `vite preview --port 4173` → `node promo/capture.cjs [--scenario add|analytics]` (съёмка, данные в $,
  касания дорожкой; `analytics` — 130 дней данных, палец по «Потрачено», подсказки, категории, день календаря, палец
  по динамике; прокрутку ведёт `scrollTo` по кадрам с нарисованным пальцем — настоящий жест на строке категории
  браузер засчитывал нажатием) → `node promo/render.cjs square|portrait <id> --scene channel --jobs 4`
  (`channel.html`: телефон на мятном фоне, палец, камера по касаниям; `portrait` 1080×1350 — телефон целиком, по
  центру, камера стоит) → `promo/media/` → коммит → адрес в `channel.ts`.
  **Посты с 3.0 — без ffmpeg:** общая сцена `promo/post.html` (canvas → WebCodecs в системном Chrome → свой mp4 с `moov` впереди), монтаж —
  `promo/posts/<версия>.js`, склейка — `node promo/render-post.cjs 3.1` (`--stills 0,3.2` — кадры на проверку). Съёмка — по готовой сборке
  (`vite preview --port 4180`; dev-сервер перезагружает страницу посреди отрезка): 3.1 — `node promo/capture-analytics.cjs [адрес] [отрезок…]`: свои
  часы страницы (`__film`: rAF, таймеры, `performance.now`, анимации), касания через CDP, палец дорисован — годится для любого экрана; 3.0 —
  `capture-scenes.cjs` и `capture-progress.cjs`. Выкладывает крон разово (`LAUNCH_ID`): 3.0 — 29.12.2026, 3.1 — 30.12.2026, по слову владельца.
