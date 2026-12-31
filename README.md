# Кошель

Telegram Mini App для учёта личных финансов: [@TrueManiManager_Bot](https://t.me/TrueManiManager_Bot).

- **Приложение** (`src/`) — React 18 + TypeScript + Vite + Tailwind + Zustand. Данные хранятся в браузере,
  облачная копия — за аккаунтом Telegram. Прод — GitHub Pages: https://karateka004.github.io/ManiManagerTrue/
- **Воркер** (`worker/`) — Cloudflare Worker: бот, облако, рейтинг, ассистент, напоминания, админка.
- **Общий код** (`shared/`) — CSV, валюты, категории, опыт: его берут и приложение, и воркер.

## Команды

```bash
npm install
npm run dev      # http://localhost:5173 (без Telegram приложение тоже работает)
npm run check    # типы и все тесты, приложение и воркер (нужен npm install и в worker/)
npm run build    # dist/
```

Воркер: `cd worker && npm install && npm run lint` (типы и все тесты бота).

## Выкладка

- Приложение — пуш в `main` → Actions «Деплой приложения» (GitHub Pages).
- Воркер — Actions «Деплой воркера» на любой пуш с изменениями в `worker/`.

Подробно об устройстве проекта, правилах и истории — в [AGENTS.md](AGENTS.md).
