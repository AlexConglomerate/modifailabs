import { keys } from '@app/keys'

/** Локально бот работает на тестовом токене — ссылка ведёт на тестового бота. */
export const botUrl = () =>
  ['localhost', '127.0.0.1'].includes(window.location.hostname) ? keys.telegram.devBotUrl : keys.telegram.botUrl
