import { z } from 'zod'

// ── Структурированный ответ модели (один вызов на сообщение клиента) ──────────────
// OpenAI structured outputs требуют, чтобы все поля были обязательными: «не знаю»
// модель выражает через null, а не через отсутствие поля.
export const botAnswerSchema = z.object({
  reply: z.string().describe('Текст ответа клиенту по-русски'),
  mood: z.enum(['ok', 'angry']).describe('angry — клиент грубит, ругается, матерится или явно недоволен'),
  escalate: z
    .enum(['none', 'out_of_base', 'angry'])
    .describe('out_of_base — вопрос, ответа на который нет в базе; angry — клиент недоволен; иначе none'),
  intent: z
    .enum(['buy', 'cancel', 'none'])
    .describe('buy — клиент хочет купить / оформляет заказ; cancel — передумал покупать; none — остальное'),
  items: z
    .array(z.object({
      productId: z.string().describe('id товара из базы'),
      quantity: z.number().int().nullable().describe('сколько штук, если клиент сказал; иначе null'),
    }))
    .describe('Товары, которые клиент сейчас хочет купить (вся корзина целиком). Пусто, если не про покупку'),
  name: z.string().nullable().describe('Имя клиента, если он его назвал в последнем сообщении'),
  phone: z.string().nullable().describe('Телефон ровно как клиент его написал в последнем сообщении'),
})

export type BotAnswer = z.infer<typeof botAnswerSchema>

// ── Черновик заявки: живёт в состоянии чата в БД между сообщениями ────────────────
export const leadDraftSchema = z.object({
  active: z.boolean(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive().nullable() })),
  name: z.string().nullable(),
  phone: z.string().nullable(),
})

export type LeadDraft = z.infer<typeof leadDraftSchema>

export const emptyDraft = (): LeadDraft => ({ active: false, items: [], name: null, phone: null })

export const escalationReasonSchema = z.enum(['out_of_base', 'angry'])
export type EscalationReason = z.infer<typeof escalationReasonSchema>
