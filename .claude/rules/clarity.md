---
paths:
  - "src/lib/clarity.ts"
  - "worker/src/clarity.ts"
  - "native/src/stubs/**"
---
# Clarity и сборка для телефона

**Clarity (записи сессий)** — `src/lib/clarity.ts`: Microsoft Clarity, только сборка для прода внутри
Telegram. Проект `z50dung9vo` (`CLARITY_ID`, не секрет; `VITE_CLARITY_ID` — для проверочных сборок; тот
же номер — `CLARITY_PROJECT` в админке и `worker/src/clarity.ts`, кнопка «Записи в Clarity» в карточке
человека). Режим маскировки проекта — Balanced (`"content":true` в загрузчике www.clarity.ms/tag/<id>),
отправка — `*.clarity.ms` (на 31.10 — t.clarity.ms, раньше g.). До старта записи `startClarity` убирает из адреса хвост `#tgWebAppData=…`
(данные входа Telegram: id, имя, подпись на сутки) — Clarity пишет адрес целиком; SDK Telegram хранит их в
sessionStorage, перезагрузка работает. Очередь вызовов — сразу в `main.tsx`, скрипт — в простое (+1 КБ gzip к стартовому чанку,
сам Clarity 26 КБ — потом). Человек — `identify` по id Telegram (фильтр «Custom user ID», подпись в
списке — тот же id). Метки: platform, source, lang, ops, owner, onboarding, onboarding_exit_at.
События: onboarding_<шаг>/done/exit, bot_write_yes/no, record_added, first_record, tab_<вкладка>,
assistant_ask, balance_tap (запись с карточки баланса: с 3.4 — через её меню); 2.16: `add_open:<plus|balance|empty|tile|due|other>` и `add_drop` (шторку НОВОЙ записи открыли /
закрыли без записи; откуда — `addOrigin()` по `window.event` и `[data-add-from]`), `streak_day`, `empty_cta/bot/demo`,
`notify_nudge_show/yes/hide`, `onboarding_notify_<ответ>`. Те же `add_open`/`add_drop` — счётчики `events` (в карточку админки, `o`/`d`). **Скрыто всё:** `data-clarity-mask` на `<body>` (режим Balanced сумм НЕ прячет —
«Потрачено 321 $ из 10,000 $» уходил текстом), открыт только неизменный интерфейс `UNMASK`
(панель вкладок, заголовки экранов и разделов, тексты и кнопки быстрого старта); `MASK` на суммах,
заметках, именах, целях, ассистенте — вторая линия. Новый открытый элемент — только без данных.
Выключается в Настройках («Помогать улучшать Кошель», `koshel:clarity` = '0'); тексты —
`settings.about_clarity`/`clarity_hint`, меняешь объём — правь их.
**Запись голым списком, без оформления** — Clarity не скачала стили: она берёт их с сайта по именам той сборки, что была
у человека. Поэтому выкатка оставляет стили, картинки и шрифты прошлых сборок на 30 дней (`scripts/keep-assets.mjs`, даты —
`old-assets.json` на сайте, тест `test-keep-assets`). `npm run deploy` с компьютера их сотрёт — выкатывай через Actions.
**Цифры Clarity в админке** (вкладка «Clarity», `worker/src/clarity.ts`): Data Export API
(`project-live-insights`, Bearer-токен проекта). Токен владелец вставляет в самой админке
(`/admin/clarity`, KV `clarity:token`; наружу — только хвост и срок из JWT; отклонённый 401/403 не
храним; после 401/403 крон молчит до нового). Лимит — 10 запросов в сутки (UTC): 00:00 МСК — итог
суток в историю `clarity:hist` + разбивка по ОС (2), 06/12/18 МСК — свежие 24 ч, «Обновить» — из
остатка, ночным двум всегда хватает; счётчик `clarity:quota:<дата>` (ночь бронирует 2 одной записью:
KV принимает в один ключ не больше записи в секунду, поправки — через 1,1 с и без исключений); 429 закрывает
дневные пути, ночь всё равно пробует. Непроверенный новый токен рабочий не заменяет. Разбор
общий (числа/подписи), незнакомые метрики видны в «Все поля выгрузки». Видео наружу Clarity не отдаёт —
админка ведёт ссылками. Тест — `test-clarity.mjs`. CSP: `www`/`scripts.clarity.ms`,
`connect-src *.clarity.ms`. Проверка — подменённый настоящий `clarity.js` в Playwright: распаковать
отправки и искать заметку, имя, суммы. Цена: под CPU ×4 при переключении вкладок 3–4 задачи по ~60 мс
на 25 действий (без записи — 0–1).

(5) **Телефон** — `native/` (Capacitor 9, свой lock и `npm --prefix native run lint`: новое имя
в `lib/clarity.ts` добавлять и в `native/src/stubs/clarity.ts`), Actions «Сборка приложения» вручную, `docs/native.md`, `docs/native-owner.md`; «На экран „Домой“» — `scripts/pwa-head.mjs`, service worker не ставим.

