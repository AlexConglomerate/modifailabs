import { type InferEntity, defineEntity, p } from '@mikro-orm/core'
import type { LeadDraft } from '../_validation/fields'

// Чат с клиентом. Пока один источник — Telegram (telegramId = id чата в Telegram).
// draft — черновик заявки между сообщениями: модель извлекает поля, код их проверяет.
// contextResetAt — когда клиент начал разговор заново (/start): в модель уходят только
// сообщения после этой отметки. Сами сообщения не удаляются — менеджер видит всю переписку.
export const Chat = defineEntity({
  name: 'Chat',
  tableName: 'chat',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    telegramId: p.string().unique(),
    username: p.string().nullable(),
    firstName: p.string().nullable(),
    draft: p.json<LeadDraft>().nullable(),
    contextResetAt: p.datetime().nullable(),
    lastMessageAt: p.datetime().onCreate(() => new Date()),
    createdAt: p.datetime().onCreate(() => new Date()),
    updatedAt: p.datetime().onCreate(() => new Date()).onUpdate(() => new Date()),
  },
})
export type IChat = InferEntity<typeof Chat>
