import { type InferEntity, defineEntity, p } from '@mikro-orm/core'

// Карточка «Менеджеру»: вопрос вне базы или недовольный клиент. Заявки сюда не попадают.
export const ManagerItem = defineEntity({
  name: 'ManagerItem',
  tableName: 'managerItem',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    chatId: p.string().index(),
    messageId: p.string().nullable(),
    reason: p.string(),
    quote: p.text(),
    botReply: p.text(),
    detail: p.text().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
})
export type IManagerItem = InferEntity<typeof ManagerItem>
