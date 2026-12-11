import { type InferEntity, defineEntity, p } from '@mikro-orm/core'

export interface LeadItem {
  productId: string
  name: string
  quantity: number
}

// Заявка. Пишет её код, когда товар, имя и телефон валидны. summary и note — то, что
// бот сказал клиенту (сумма, доставка, пометка о наличии), посчитано кодом из базы.
export const Lead = defineEntity({
  name: 'Lead',
  tableName: 'lead',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    chatId: p.string().index(),
    name: p.string(),
    phone: p.string(),
    items: p.json<LeadItem[]>(),
    itemsText: p.string(),
    summary: p.string(),
    note: p.text().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
})
export type ILead = InferEntity<typeof Lead>
