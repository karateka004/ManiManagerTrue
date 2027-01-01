---
paths:
  - "scripts/**"
  - "worker/scripts/**"
  - "package.json"
  - "worker/package.json"
  - ".github/workflows/**"
---
# Проверки, сценарии, замеры

## Быстрая проверка
`npm run check` из корня — все шаги обоих `lint` параллельно: ~10 с вместо ~45, печатает итог и хвост упавших. `npm run check app|worker` — одна
сторона, `npm run check streak xp` — шаги по слову. Список шагов берётся из `lint` в `package.json` (`scripts/check.mjs`), новый тест добавляй туда.
Actions гоняют сам `lint`. Сколько проверок в тесте — печатает он сам, здесь эти числа не вести.

## Стек и команды
React 18 + TS 5.6 + Vite 5 + Tailwind 3 (`darkMode: 'class'`) + Zustand 5 (persist) + dayjs (framer-motion убран в 3.0 — движение своё, `lib/motion.ts`). Бэкенд: Cloudflare Workers + Wrangler 3, KV `REFERRALS`. План Cloudflare — Paid.

Фронт (корень): `npm run dev` (:5173) · `npm run lint` (tsc + `scripts/check-tw-opacity.mjs` + `scripts/check-i18n.mjs` — словари разделов + `scripts/test-sync.mjs` — 43 +
`scripts/test-overview.mjs` — расчёты Аналитики, 126 + `scripts/test-year.mjs` — «Итоги года», 40 + `scripts/test-lab.mjs` — гонка, мост, находки, «а если», итоги месяца, 151 + `scripts/test-budget.mjs` — «можно в день», платежи впереди, перенос, итог месяца, смена дня, persist, 36 + `scripts/test-advent.mjs` —
адвент, 260 + `scripts/test-streak.mjs` — серия записей, 57 + `scripts/test-xp.mjs` — потолки опыта `shared/xp.ts` против наград заданий и адвента + `scripts/check-releases.mjs` — `RELEASE_VERSIONS` = `RELEASES`) ·
`npm run build` (`dist/`).
Воркер (`worker/`): `npm run lint` (типы + сверки списков с приложением + все тесты: entry,
reply, analytics, reminders, answer, csv, sync, media, promo, storage, channel, clarity, weekly,
limits, story, rates, recurring, debts, tz, referrals, cost — сколько операций KV и разборов JSON на запрос и крон) · `npx wrangler dev --local --port 8787` +
`node scripts/test-webhook.mjs` (сквозной прогон без Telegram) · `npx wrangler tail`.
Сценарии в браузере — `scripts/e2e/` (Playwright; в зависимостях его нет: `npm i --no-save playwright` +
`npx playwright install chromium`): `npm run build` → `npx vite preview --port 4180` → `node scripts/e2e/<имя>`
(`BASE=` — другой адрес): `tour` (128 проверок — весь путь, низкие экраны 320–375 и альбомная 640×360, светлая тема, «меньше движения», отмена записи, повтор (не поверх шторки), ссылка, Escape, перезапуск из Настроек, вернувшийся с облаком), `analytics` (67 — период, палец по главному графику, находки, шары и строки → карточка категории, календарь с режимами и картой года,
покупки, месяцы, платежи, «а если» с лимитом, итоги месяца в «Находках» и на Главной 3-го числа, «Спроси Кошель», 320 px, пусто), `advent` (99 — часы страницы подменены: тизер 26.11 (календарь
под плитками, снегирь), 5 декабря (точка, карточка Главной → прокрутка к календарю, окошко дня с серией и подарком под
календарём, «Надеть», действие, повтор, пропущенное за монеты, правила за «?»), 7-е (заморозка), 13-е (сундучок), 31-е (итоги
года), 2 января (главный подарок и «мало окошек»), 15 января, Магазин, 320 px/светлая — титул и «Взять титул»; стор 18 → 19), `budget` (28 — подсказка «обычный месяц» на Главной, редактор с готовыми суммами, «Осталось», темп, «Куда уходит», «Изменить» → Enter, «Лимиты», «Убрать бюджет», 320 px), `recurring` (12 — ручной регулярный платёж: ⟳ в правке траты, блок «Платежи» Аналитики, «×» и «Вернуть»), `streak` (44 —
серия: первая запись дня, касание плитки, «Отменить», запись бота с `at`, «Пора записать», адвент, 320 px), `empty-home` (50 — пустая Главная
новичка, демо), `notify` (42 — итог недели: карточка, Настройки, час напоминаний, итог обучения), `i18n-keys` (42 — 20 экранов и шторок на ru и en без сырых ключей), `balance` (34), `balance-menu` (47 — меню карточки), `balance-touch`, `navbar`
(274 — нижняя панель: вкладки, «+», листание пальцем, быстрые нажатия, края экранов, запасной вид, контраст по пикселям в обеих темах, точка адвента, изгиб у кромки; `ONLY=glass` — один раздел, `THEME=dark` — контраст в одной теме), `keypad`
(касания CDP), `dark-audit [dark|light]`, `clarity-privacy` (что уходит в Clarity; загрузчик и clarity.js
качает в `.cache/`). После деплоя: `node scripts/e2e/pages-compare.mjs` (dist == Pages побайтно; на Windows с `core.autocrlf=true`
`index.html` и `flags/LICENSE.md` расходятся только концами строк — рабочая копия в CRLF; сборка CI может переставить две строки
`preload` шрифтов в `index.html` — сверяй его отсортированным) и
`node --import ./worker/scripts/ts-resolve.mjs scripts/e2e/admin-live.mjs` (живая админка == код).

- **`noUnusedLocals` включён** (приложение и воркер): неиспользуемый импорт или переменная — ошибка `tsc`. Ключи словаря `i18n.ts`
  проверяются только поиском: ключ, собранный из кусков (`'level.t' + n`, `'inv.kind_' + k`, `'reward.' + id`), текстом не найдётся.

- **Настоящий WebKit в облачной песочнице:** `apt-get install webkit2gtk-driver gir1.2-webkit2-4.1 python3-gi libegl-mesa0 libgl1-mesa-dri` → окно WebView на
  `python3.12` + `gi` под `xvfb-run`, съёмка `ffmpeg -f x11grab`. Что на композиторе — видно, если занять главный поток после нажатия: такая анимация едет
  дальше. Правила ускорения общие с iOS, но скорость рисования (без видеокарты) — нет.
- **Замеры «до/после» — в `git worktree`**, не `git stash` и не `git checkout -- файл` (откатывает
  правки) — сначала коммит. `vite.config.js`/`.d.ts` и `*.tsbuildinfo` — вывод `tsc -b`, не в git;
  `vite.config.js` перекрывает `.ts`, поэтому конфиг правь в `.ts` и пересобирай.

- **Число операций в замерах — из стора**, не из localStorage (persist пишет с задержкой).

- **`[data-day]` — и у клеток календаря Аналитики, и у окошек адвента** (скрытые вкладки отрисованы): в сценариях —
  `.adv-door[data-day]` внутри открытой панели (`.tab-panel:not([data-off]) [data-advent-calendar]`), иначе клик уходит в скрытый календарь.

- **Тест с датой в фикстуре — часы кода ставь на ту же дату** (сдвиг `Date.now`, как в `test-answer`/`test-recurring`): обработчик бота
  берёт «сейчас» сам, и тест падает, когда фикстура уходит в прошлое. Проверка всех тестов «в будущем» — прелоад, подменяющий `Date`
  (сдвиг +22/+52/+83/+205 дней), перед релизом воркера не лишняя: красный `lint` молча блокирует выкат.
