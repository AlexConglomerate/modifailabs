import { type InferEntity, defineEntity, p } from '@mikro-orm/core'

// Журнал расходов на модели: одна строка = один вызов. По этой таблице считаются все
// лимиты (сообщения и $ на аккаунт в день, потолок бота, бюджет проверок с сайта).
// scenario: bot (Telegram) | eval_bot (ответ бота в прогоне) | judge (судья в прогоне).
export const AiUsage = defineEntity({
  name: 'AiUsage',
  tableName: 'aiUsage',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    scenario: p.string(),
    chatId: p.string().nullable(),
    runId: p.string().nullable(),
    evalSource: p.string().nullable(),
    model: p.string(),
    inputTokens: p.integer().default(0),
    outputTokens: p.integer().default(0),
    costUsd: p.double().$type<number>().default(0),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
  indexes: [{ properties: ['scenario', 'createdAt'] }, { properties: ['chatId', 'createdAt'] }],
})
export type IAiUsage = InferEntity<typeof AiUsage>
