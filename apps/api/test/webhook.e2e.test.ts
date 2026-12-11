import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MikroORM } from '@mikro-orm/postgresql'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import type { RouterClient } from '@orpc/server'
import { keys } from '@app/keys'
import { ormConfig } from '../mikro-orm.config'
import { initOrm } from '../src/db'
import { createHttpServer } from '../src/app'
import { createTelegramBot } from '../src/telegram/telegramBot'
import type { ChannelNotifier } from '../src/bot/ports'
import type { AppRouter } from '../src/router'
import { scriptedLlm } from './fakeLlm'

// Сквозной тест через HTTP: вебхук Telegram с secret_token → «хочу Z5» → имя → телефон →
// заявка видна через oRPC-список заявок, канал менеджера получил пост. Telegram API подменён
// трансформером grammY, модель — заглушкой, БД — настоящий Postgres (отдельная база *_test).
// Всегда локальный docker-Postgres: тест не должен трогать базу из DATABASE_URL (она может быть продовой).
const adminDbUrl = process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://shop:shop@localhost:5433/shop'
const testDbUrl = adminDbUrl.replace(/\/[^/?]+(\?|$)/, '/shop_test$1')
const secret = 'test-secret'

let orm: MikroORM
let server: Server
let baseUrl: string
const apiCalls: { method: string; payload: Record<string, unknown> }[] = []
const channelPosts: Parameters<ChannelNotifier['post']>[0][] = []

const update = ({ id, text }: { id: number; text: string }) => ({
  update_id: id,
  message: {
    message_id: id,
    date: Math.floor(Date.now() / 1000),
    chat: { id: 4242, type: 'private', first_name: 'Айбек', username: 'aibek_test' },
    from: { id: 4242, is_bot: false, first_name: 'Айбек', username: 'aibek_test' },
    text,
  },
})

const postUpdate = ({ body, token = secret }: { body: unknown; token?: string }) =>
  fetch(`${baseUrl}${keys.telegram.webhookPath}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': token },
    body: JSON.stringify(body),
  })

beforeAll(async () => {
  const admin = await MikroORM.init(ormConfig({ clientUrl: adminDbUrl }))
  await admin.em.getConnection().execute('create database shop_test').catch(() => undefined)
  await admin.close()

  orm = await initOrm({ clientUrl: testDbUrl })
  await orm.em.getConnection().execute('truncate "chat", "message", "lead", "managerItem", "aiUsage"')

  const { llm } = scriptedLlm({
    script: ({ message }) =>
      message.includes('Z5') ? { reply: 'Как вас зовут и какой телефон?', intent: 'buy', items: [{ productId: 'z5', quantity: null }] }
        : message.startsWith('+996') ? { reply: 'Спасибо!', intent: 'buy', phone: message }
          : { reply: 'Теперь телефон, пожалуйста.', intent: 'buy', name: message },
  })
  const channel: ChannelNotifier = { post: async (post) => { channelPosts.push(post) } }
  const overrides = { botLlm: llm, channelNotifier: channel }

  const bot = createTelegramBot({
    token: '123:test',
    orm,
    overrides,
    botInfo: {
      id: 1, is_bot: true, first_name: 'Shop', username: 'shop_test_bot',
      can_join_groups: false, can_read_all_group_messages: false, supports_inline_queries: false,
      can_connect_to_business: false, has_main_web_app: false,
    } as never,
  })
  bot.api.config.use(async (_prev, method, payload) => {
    apiCalls.push({ method, payload: payload as Record<string, unknown> })
    const result = method === 'sendMessage'
      ? { message_id: apiCalls.length, date: 0, chat: { id: 4242, type: 'private' }, text: (payload as { text: string }).text }
      : true
    return { ok: true, result } as never
  })

  server = createHttpServer({ orm, overrides, webhook: { bot, secret } })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  server?.close()
  await orm?.close()
})

describe('вебхук Telegram → заявка', () => {
  it('без secret_token вебхук отклоняется', async () => {
    const res = await postUpdate({ body: update({ id: 1, text: 'хочу Z5' }), token: 'wrong' })
    expect(res.status).toBe(401)
  })

  it('хочу Z5 → имя → телефон: заявка в oRPC-списке и пост в канале', async () => {
    for (const [index, text] of ['хочу купить Z5', 'Айбек', '+996 555 123 456'].entries()) {
      const res = await postUpdate({ body: update({ id: 10 + index, text }) })
      expect(res.status).toBe(200)
    }

    const replies = apiCalls.filter((call) => call.method === 'sendMessage').map((call) => call.payload.text)
    expect(replies.at(-1)).toContain('Записал: Айбек, +996 555 12-34-56, Робот-пылесос Z5 × 1')

    const client: RouterClient<AppRouter> = createORPCClient(new RPCLink({ url: `${baseUrl}/rpc` }))
    const leads = await client.leadList()
    expect(leads).toEqual([expect.objectContaining({ name: 'Айбек', phone: '+996 555 12-34-56', itemsText: 'Робот-пылесос Z5 × 1' })])

    expect(channelPosts).toEqual([expect.objectContaining({ kind: 'lead', chatId: leads[0].chatId })])

    const dialog = await client.dialogGet({ id: leads[0].chatId })
    expect(dialog.dialog.hasLead).toBe(true)
    expect(dialog.messages.some((message) => message.role === 'event' && message.text === 'заявка записана')).toBe(true)
  })
})
