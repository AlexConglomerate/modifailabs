import { type InferEntity, defineEntity, p } from '@mikro-orm/core'

// Сообщение в ленте диалога. role: client | bot | event (служебная отметка в ленте:
// «заявка записана», «передано менеджеру: вне базы»).
// replaced — ответ модели не прошёл проверку чисел и заменён шаблоном; replacedDetail — что
// именно не прошло, originalText — что хотела сказать модель.
export const Message = defineEntity({
  name: 'Message',
  tableName: 'message',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    chatId: p.string().index(),
    role: p.string(),
    text: p.text(),
    replaced: p.boolean().default(false),
    replacedDetail: p.text().nullable(),
    originalText: p.text().nullable(),
    model: p.string().nullable(),
    inputTokens: p.integer().default(0),
    outputTokens: p.integer().default(0),
    costUsd: p.double().$type<number>().default(0),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
  indexes: [{ properties: ['chatId', 'createdAt'] }],
})
export type IMessage = InferEntity<typeof Message>
