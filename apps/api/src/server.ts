import { keys } from '@app/keys'
import { env, isProd } from './env'
import { initOrm } from './db'
import { logger } from './logger'
import { createHttpServer } from './app'
import { createTelegramBot } from './telegram/telegramBot'
import { TelegramChannel } from './telegram/telegramChannel'
import { telegramRuntime } from './telegram/telegramRuntime'
import { EvalRunRepository } from './evals/wrapper/evalRun.repo'

const orm = await initOrm()
await new EvalRunRepository(orm.em.fork()).failStaleRuns()

// Прод — вебхук (входящий апдейт будит уснувший сервис, при деплое нет двух long polling).
// Локально — long polling, только с отдельным токеном тестового бота.
const token = isProd ? env.TOKEN_BOT : env.TOKEN_BOT_DEV
const siteUrl = env.RENDER_EXTERNAL_URL ?? `http://localhost:${env.PORT}`
const bot = token ? createTelegramBot({ token, orm }) : null
if (bot) telegramRuntime.setChannel({ notifier: new TelegramChannel(bot.api, siteUrl) })

const server = createHttpServer({
  orm,
  webhook: bot && isProd ? { bot, secret: env.TELEGRAM_WEBHOOK_SECRET! } : undefined,
})

server.listen(env.PORT, async () => {
  logger.info({ port: env.PORT, prod: isProd, bot: bot ? (isProd ? 'webhook' : 'polling') : 'off' }, 'api started')
  if (!bot) {
    logger.warn({}, 'Telegram bot is off locally: set TOKEN_BOT_DEV to run a test bot with long polling')
    return
  }
  // Меню команд в Telegram: так сброс разговора находится без README.
  await bot.api
    .setMyCommands([{ command: 'start', description: keys.bot.texts.startCommand }])
    .catch((error) => logger.warn({ error }, 'telegram setMyCommands failed'))
  if (isProd) {
    await bot.api.setWebhook(`${env.RENDER_EXTERNAL_URL}${keys.telegram.webhookPath}`, {
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ['message'],
      drop_pending_updates: false,
    })
    logger.info({}, 'telegram webhook set')
  } else {
    await bot.api.deleteWebhook()
    // Ошибка polling (например, 409: этот же токен уже опрашивает другой процесс) не роняет сайт.
    bot.start({ allowed_updates: ['message'] }).catch((error: unknown) => {
      logger.error({ err: error }, 'Telegram polling stopped: is another local copy of the bot running?')
    })
  }
})

const shutdown = async () => {
  if (bot && !isProd) await bot.stop()
  server.close()
  await orm.close()
  process.exit(0)
}
process.on('SIGTERM', () => void shutdown())
process.on('SIGINT', () => void shutdown())
