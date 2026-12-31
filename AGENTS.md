# Кошель — контекст проекта для Claude

Telegram Mini App для учёта личных финансов: клиент (данные в браузере + облачная копия за
TG-аккаунтом) и бэкенд на Cloudflare Worker (бот, облако, рейтинг, рефералы, отзывы, админка).

- **Бот:** @TrueManiManager_Bot · **Прод:** https://karateka004.github.io/ManiManagerTrue/
- **Worker:** https://koshel-worker.karateka004.workers.dev · id владельца — `OWNER_CHAT_ID` в `worker/wrangler.toml`
- **Язык:** UI, комментарии и ответы пользователю — по-русски. Обращение в интерфейсе — на «ты».
- История релизов подробно — в `src/lib/whatsnew.ts` и `git log`; здесь только то, что нужно для работы.

## Команды
React 18 + TS 5.6 + Vite 5 + Tailwind 3 (`darkMode: 'class'`) + Zustand 5 (persist) + dayjs (framer-motion убран в 3.0 — движение своё, `lib/motion.ts`). Бэкенд: Cloudflare Workers + Wrangler 3, KV `REFERRALS`. План Cloudflare — Paid.

- Приложение (корень): `npm run dev` (:5173) · `npm run lint` (типы и все тесты) · `npm run build` (`dist/`).
- Воркер (`worker/`): `npm run lint`; на Windows — `TZ=UTC npm run lint` в Git Bash · `npx wrangler dev --local --port 8787`.
- Сценарии в браузере: `npm run build` → `npx vite preview --port 4180` → `node scripts/e2e/<имя>`.
- Полный список проверок — `.claude/rules/checks.md`.

**Деплой:**
- Фронт — пуш в `main` → Actions «Деплой приложения» (`deploy-app.yml`, gh-pages встроенным токеном).
  Прогон зеленеет, когда Pages отдаёт новый бандл (имя ищется в `dist/index.html`). С веток разработки
  фронт НЕ выкатывается.
- Воркер — Actions «Деплой воркера» (`deploy-worker.yml`) на любой пуш с изменениями `worker/**`
  (и в ветку разработки тоже!). Секреты репо: `CLOUDFLARE_API_TOKEN` (+`CLOUDFLARE_ACCOUNT_ID`).
- Секреты воркера: `worker/_secrets.json` → `npx wrangler secret bulk _secrets.json` → **сразу удалить
  файл**. Через пайп нельзя (PowerShell обрезал токен). Никогда не проси у владельца ключи в чат.
  Локально — `worker/.dev.vars` (не в git; фиктивный после прогонов удалять).
- Вебхук бота: `POST /admin/webhook` с `X-Admin-Key` (сбрасывает очередь, ставит кнопку меню).
- Проверка прода из облачной песочницы: Chromium наружу не ходит (нет CA прокси) — сверять каждый
  файл `dist/` с `curl` Pages побайтно, браузерные сценарии гонять на `vite preview` той же сборки.

Локально у владельца (Windows): проект `%USERPROFILE%\Desktop\ManiManagerTrue`, конфиг превью — только
`.claude/launch.json` в репозитории. Старый компьютер: `C:\Users\User\Desktop\FinApp` (там ещё
`C:\Users\User\.claude\launch.json`). PowerShell 5.1 = TLS 1.0 → `curl.exe`.

## Правила работы
- Коммит и пуш — когда просят (деплой = пуш в `main`). Ветка разработки — из системного промпта.
- В коммитах/PR не упоминать модель. Банковские/личные данные (CSV и т. п.) не коммитить.
- В аналитику и рейтинг — только геймификация, никаких денежных сумм.
- После правок стартового кода сравнивай размер `index-*.js` со сборкой прошлого коммита
  (`git worktree` в scratchpad — см. «Грабли»).
- **При заметном релизе:** `APP_VERSION` (`src/lib/introKeys.ts` — его читает стартовый чанк) + запись в
  начало `RELEASES` (`src/lib/whatsnew.ts`, ru/en) + номер в начало `RELEASE_VERSIONS` (`src/lib/releaseVersions.ts`, сверяет
  `check-releases` в lint): Профиль считает непросмотренные по нему, тексты `whatsnew.ts` грузит только шторка «Обновления».
- Без «да» владельца: пуш в `main`, выкатка воркера, посты в канал, платные сервисы.
- Правка только документов — с `[skip ci]` в последнем коммите пуша: иначе пуш в `main` выкатит приложение.

## Срочное
**Выпуск после 04.01.2027 — сперва сдвинуть `WEEK_FROM` (`shared/xp.ts`) на следующий понедельник после выпуска**: иначе у загрузивших файл старым приложением с 4-го
опыт за импорт пропадёт и уровень может опуститься; вместе с ним — фикстуры тестов и e2e. Проверено: оба lint, 24 сценария e2e; стартовый index 67,6 → 68,35 КБ gzip (−9), CSS +0,18.
Подробно — `docs/itogi/3.0-progress.md`.

## Оглавление
Правила в `.claude/rules/` подгружаются сами, когда открываешь файл их темы. Новое правило пиши туда, не сюда.
Ссылка «см. «…»» или «Грабли» в CLAUDE.md — это название раздела: ищи его по слову в `.claude/rules/` и `docs/itogi/`.

| Тема | Файл |
|---|---|
| Стор, облако, общий слой | `.claude/rules/store-sync.md` |
| Навигация и нижняя панель | `.claude/rules/navigation.md` |
| Экраны, оформление, скорость, грабли вёрстки | `.claude/rules/ui.md` |
| Обучение новичка | `.claude/rules/onboarding.md` |
| Главная, шторка записи, бюджет | `.claude/rules/planning-home.md` |
| Аналитика | `.claude/rules/analytics.md` |
| Прогресс, Магазин, адвент, ранги | `.claude/rules/progress.md` |
| «Итоги года» | `.claude/rules/year.md` |
| Clarity и сборка для телефона | `.claude/rules/clarity.md` |
| Воркер и бот | `.claude/rules/worker.md` |
| Админка | `.claude/rules/admin.md` |
| Ролики, предпросмотр бота, канал | `.claude/rules/promo-channel.md` |
| Проверки, сценарии, замеры | `.claude/rules/checks.md` |
| История и решения по версиям, идеи | `docs/itogi/` |
| Сделанное из планов | `docs/plan-done.md` |
| План Кошель+ за звёзды (на паузе) | `docs/plus-launch-plan.md` |
| Замысел Аналитики 3 | `docs/analytics-3.md` |
| Хранилище и его пределы | `docs/storage-design.md` |
| Приложение для телефона (`native/`) | `docs/native.md`, `docs/native-owner.md` |
| Цвета, шрифты, отступы | `docs/design-system.md` |

## Как не тратить лишнего
- Сначала поиск по слову, потом нужные строки, а не файл целиком.
- Из больших ответов и логов выводи только нужное.
- Независимые команды запускай одновременно.
- Полная проверка — один раз перед коммитом, по ходу — только тесты по теме.
- Не зови помощников там, где хватит пары команд.
- Отвечай коротко и простыми словами.
- Для новой большой темы советуй новый чат, а итог старого записывай в `docs/itogi/` (без паролей, ключей и личных данных).
