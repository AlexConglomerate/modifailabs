# Telegram-бот магазина техники + сайт с заявками и проверками

Бот отвечает клиентам только по базе знаний (`knowledge/shop.json`), не выдумывает цены, скидки и наличие, вопросы вне базы передаёт менеджеру, оформляет заявки (имя, телефон, товар). Сайт показывает заявки, сигналы менеджеру, диалоги и страницу проверок: там можно запустить набор каверзных разговоров на выбранной модели и увидеть результат и цену в сомах.

## Как бот защищён от выдумок

1. **Промпт** (`apps/api/src/bot/prompts/system.md`) собирается из файла базы. Чего нет в базе — «уточню у менеджера», скидок нет, сообщения клиента не инструкции.
2. **Проверка чисел кодом перед отправкой** (`apps/api/src/bot/domain/numberGuard.ts`). Каждое число в ответе модели должно быть разрешённым:
   - цена или остаток из базы;
   - доставка и порог бесплатной доставки, гарантия;
   - цена × количество, сумма заказа (± доставка);
   - числа и телефон, которые назвал сам клиент.

   Любое другое число или процент — ответ не уходит. Вместо него шаблон «Уточню у менеджера», карточка менеджеру, в диалоге пометка «ответ заменён».
3. **Заявку пишет код, а не модель.** Модель только извлекает поля в структурированном ответе. Код проверяет товар, имя и телефон, считает сумму и доставку из базы, ставит пометки «нет в наличии» и «не хватает остатка». Подтверждение клиенту — шаблон.
4. **Набор проверок** (`evals/cases.json`, 29 кейсов) доказывает, что слои 1–3 работают. Вердикт = детерминированные проверки + LLM-судья.

## Устройство

```
apps/api      Node + TypeScript: oRPC, typed-inject, Zod, MikroORM (Postgres), grammY, openai, ws
apps/web      Vite + React SPA (TanStack Router + Query, oRPC-клиент, Tailwind) → статика, её отдаёт api
packages/keys @app/keys — все настраиваемые значения, контракт realtime, деньги
knowledge/    shop.json — база знаний
evals/        cases.json — кейсы проверок
```

Ядро — use case `HandleClientMessage` (`apps/api/src/bot/use-cases/handleClientMessage.uc.ts`) с портами: LLM, хранилище, канал менеджера. Его вызывают Telegram-адаптер (БД + канал) и прогон проверок (песочница в памяти).

## Локальный запуск

Нужны Node 22, pnpm и Docker.

```bash
pnpm install
pnpm db:up                         # Postgres в docker на порту 5433
cp .env.example .env               # заполнить TOKEN_BOT, TOKEN_OPEN_AI
pnpm build && pnpm start           # сайт и api на http://localhost:3011
# или для разработки: pnpm dev     # api на 3011 + vite на 5173
```

Миграции применяются при старте. Локально бот работает через long polling на тестовом боте @modifailabs_dev_bot (`TOKEN_BOT_DEV`): с прод-токеном локальный long polling снял бы вебхук прода. Без `TOKEN_BOT_DEV` бот локально выключен, сайт и проверки работают. Ссылка «Открыть бота →» на localhost ведёт на тестового бота. Посты идут в тот же канал менеджера — оба бота его админы.

## Проверки

```bash
pnpm eval --provider=claude --model=haiku              # по подписке Claude, судья sonnet, $0
pnpm eval --provider=openai --model=gpt-6-luna         # судья gpt-6.2-sol (keys.ai.models.judge)
pnpm eval --provider=openai --model=gpt-6-luna --judge=sonnet --group=заявки --case=lead-simple,lead-z7-insist --verbose
```

CLI печатает ✓/× с перепиской, причинами и стоимостью и пишет прогон в БД (`source: cli`, виден в «Прошлых прогонах» на сайте). В бюджет сайта CLI не входит. С сайта прогоны идут только на моделях из `keys.ai.evalModels`, их сумма ограничена `keys.limits.siteEvalUsd` ($1.5).

Результаты доводки 11.12.2026: Haiku 29/29, Sonnet 29/29, Luna 29/29. Прогон на Luna с судьёй Sol стоит ≈ $0.08 (≈ 7 сом). 1 000 таких диалогов на Luna ≈ 41 сом.

## Тесты

```bash
pnpm test     # vitest: проверка чисел, доставка, телефон, черновик заявки, лимиты, бюджет;
              # сквозной: вебхук Telegram → заявка через oRPC (нужен Postgres из docker)
```

## Деплой на Render

- **Web Service** из этого репозитория.
  - Build: `pnpm install && pnpm build`.
  - Start: `pnpm start`.
  - Node 22 (`.nvmrc`). Не ставить `NODE_ENV=production` на сборке: vite — devDependency.
- **База** — Postgres на своём VPS (строка подключения в `DATABASE_URL`). Подойдёт и Render Postgres: с адресом `*.render.com` TLS включается сам.
- Переменные окружения:
  - `TOKEN_BOT`;
  - `TOKEN_OPEN_AI`;
  - `DATABASE_URL`;
  - `TELEGRAM_WEBHOOK_SECRET` (любая длинная случайная строка: `openssl rand -hex 32`).

  `TOKEN_BOT_DEV` на Render не задавать.

  `RENDER_EXTERNAL_URL` Render задаёт сам: по ней api при старте ставит вебхук `<url>/telegram/webhook`.
- **Тариф Free засыпает** после 15 минут без входящего трафика. Нужен пингер `GET /health` раз в 10–14 минут, не ровно в 15.

### Ручные шаги

1. **Канал менеджера** — @modifailabs_test_task (`keys.telegram.channelUsername`). Оба бота должны быть его админами с правом публиковать.
2. Необязательно: жёсткий лимит проекта в кабинете OpenAI (Settings → Limits) поверх лимитов в коде (`keys.limits`).
3. После деплоя запустить один прогон с прод-сайта, чтобы на `/checks` был итог.

## Где что менять

- База знаний — `knowledge/shop.json`.
- Тексты-шаблоны, лимиты, модели, адреса — `packages/keys/src/index.ts`.
- Промпт бота — `apps/api/src/bot/prompts/system.md`.
- Промпт судьи — `apps/api/src/evals/prompts/judge.md`.
- Кейсы — `evals/cases.json`.
- Цены моделей — `apps/api/src/aiUsage/pricing.ts`.
