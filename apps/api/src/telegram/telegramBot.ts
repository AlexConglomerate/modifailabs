import { Bot, type Context } from 'grammy'
import type { MikroORM } from '@mikro-orm/postgresql'
import type { BotConfig, Context as Ctx } from 'grammy'
import { createAppInjector, type InjectorOverrides } from '../container'
import { logger } from '../logger'
import type { ClientInput } from '../bot/use-cases/handleClientMessage.uc'

// Telegram-адаптер: апдейт → чат в БД → HandleClientMessage → ответ. Только личные чаты.
// Сообщения одного чата обрабатываются по очереди: иначе два быстрых сообщения подряд
// читали бы и писали черновик заявки одновременно.
export const createTelegramBot = ({ token, orm, overrides = {}, botInfo }: {
  token: string
  orm: MikroORM
  overrides?: InjectorOverrides
  botInfo?: NonNullable<BotConfig<Ctx>['botInfo']>
}) => {
  const bot = new Bot(token, botInfo ? { botInfo } : undefined)
  const queues = new Map<number, Promise<unknown>>()

  const handle = ({ ctx, input }: { ctx: Context; input: ClientInput }) => {
    const chatId = ctx.chat!.id
    const run = async () => {
      const injector = createAppInjector({ em: orm.em.fork(), orm, overrides })
      const chat = await injector.resolve('ChatRepository').upsertTelegramChat({
        telegramId: String(chatId),
        username: ctx.from?.username ?? null,
        firstName: ctx.from?.first_name ?? null,
      })
      void ctx.replyWithChatAction('typing').catch(() => undefined)
      const result = await injector.resolve('HandleClientMessageUseCase').execute({ chatId: chat.id, input })
      await ctx.reply(result.reply)
    }
    const next = (queues.get(chatId) ?? Promise.resolve()).then(run, run)
    const tail = next.catch(() => undefined)
    queues.set(chatId, tail)
    void tail.then(() => { if (queues.get(chatId) === tail) queues.delete(chatId) })
    return next
  }

  bot.use(async (ctx, next) => {
    if (ctx.chat?.type === 'private') await next()
  })
  bot.command('start', (ctx) => handle({ ctx, input: { kind: 'start' } }))
  bot.on('message:text', (ctx) => handle({ ctx, input: { kind: 'text', text: ctx.message.text } }))
  bot.on('message', (ctx) => handle({ ctx, input: { kind: 'non_text' } }))
  bot.catch(({ error, ctx }) => logger.error({ error, updateId: ctx.update.update_id }, 'telegram update failed'))

  return bot
}
