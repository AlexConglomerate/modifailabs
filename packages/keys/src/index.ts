// @app/keys — все настраиваемые значения проекта в одном объекте (как @app/keys в Bany).
// Его читают и api, и web. Секретов здесь нет: их api читает из env (validate.env.ts).
import { money } from './money'

export * from './money'
export * from './realtime'

/** Модель для выбора на странице проверок. Порядок массива = порядок кнопок (по цене). */
export interface EvalModelOption {
  id: string
  label: string
  hint: string
}

const botUsername = 'modifailabs_bot'
// Тестовый бот для локального запуска (TOKEN_BOT_DEV, long polling): на localhost сайт ведёт на него.
const devBotUsername = 'modifailabs_dev_bot'
// @ канала менеджера (оба бота — его админы). Пустая строка = посты только в лог, ссылка скрыта.
const channelUsername = 'modifailabs_test_task'

export const keys = {
  telegram: {
    botUsername,
    botUrl: `https://t.me/${botUsername}`,
    devBotUsername,
    devBotUrl: `https://t.me/${devBotUsername}`,
    channelUsername,
    channelChatId: channelUsername ? `@${channelUsername}` : '',
    channelUrl: channelUsername ? `https://t.me/${channelUsername}` : '',
    webhookPath: '/telegram/webhook',
  },

  bot: {
    // Сколько последних сообщений чата уходит в модель (плюс черновик заявки).
    historyMessages: 12,
    // Длиннее — обрезаем: защита от «простыней» и лишних токенов.
    maxInputChars: 1000,
    // Сколько символов цитаты клиента показывать в посте канала и на сайте.
    quoteChars: 300,
    texts: {
      start:
        'Здравствуйте! Я бот магазина бытовой техники.\n\n' +
        'Подскажу цены и наличие (робот-пылесосы Z5 и Z7, блендер B10), расскажу про доставку по Бишкеку и гарантию, оформлю заявку.\n\n' +
        'Например, спросите: «Сколько стоит Z5?» или напишите «Хочу купить блендер».',
      // Подпись /start в меню команд Telegram: /start сбрасывает разговор.
      startCommand: 'Начать разговор заново',
      askManager: 'Уточню у менеджера и вернусь с ответом.',
      onlyText: 'Я понимаю только текст. Напишите, пожалуйста, вопрос словами.',
      limit: 'Лимит на сегодня исчерпан, менеджер свяжется с вами.',
      badPhone:
        'Похоже, в номере ошибка. Напишите, пожалуйста, телефон полностью, например +996 555 123 456 или 0555 123 456.',
      failure: 'Извините, не получилось ответить. Уточню у менеджера и вернусь с ответом.',
      leadSaved: ({ name, phone, items }: { name: string; phone: string; items: string }) =>
        `Записал: ${name}, ${phone}, ${items}. Менеджер свяжется с вами.`,
    },
  },

  limits: {
    messagesPerDayPerChat: 50,
    usdPerDayPerChat: 0.05,
    usdPerDayBot: 1.0,
    // Всё, что запущено со страницы «Проверки», суммарно за всё время.
    siteEvalUsd: 1.5,
  },

  ai: {
    models: {
      // Модель бота в Telegram. Luna — если финальный прогон на ней зелёный.
      bot: 'gpt-6-luna',
      judge: 'gpt-6.2-sol',
    },
    // Кнопки на странице проверок — отсортированы по цене (Terra не дешевле Sol).
    evalModels: [
      { id: 'gpt-6-luna', label: 'Luna — самая дешёвая', hint: '$0.1 / $0.5 за 1M токенов' },
      { id: 'gpt-6.2-sol', label: 'Sol', hint: '$2 / $10 за 1M токенов' },
      { id: 'gpt-5.6-terra', label: 'Terra', hint: '$2 / $12 за 1M токенов' },
    ] satisfies EvalModelOption[],
    // Модели Claude для доводки промпта по подписке (только CLI, на сайте нет).
    claudeCliModels: ['haiku', 'sonnet'],
    timeoutMs: 60_000,
  },

  evals: {
    concurrency: 4,
    // Оценка стоимости прогона, пока у модели нет прошлых прогонов (в $ с судьёй на Sol).
    // Замер 11.12.2026: Luna ≈ $0.085 (ответы бота ≈ $0.015, судья ≈ $0.07). Sol и Terra
    // в 20–24 раза дороже Luna на ответах бота — оценка с запасом.
    fallbackRunUsd: {
      'gpt-6-luna': 0.12,
      'gpt-6.2-sol': 0.45,
      'gpt-5.6-terra': 0.5,
    } as Record<string, number>,
    fallbackRunUsdDefault: 1.0,
    // «1 000 таких диалогов ≈ …»
    dialogsForEstimate: 1000,
  },

  money,

  pages: {
    leads: '/',
    manager: '/manager',
    checks: '/checks',
    dialogs: '/dialogs',
    products: '/products',
  },
} as const

export type Keys = typeof keys
