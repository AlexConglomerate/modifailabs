import { type InferEntity, defineEntity, p } from '@mikro-orm/core'

// Прогон набора проверок. costUsd = ответы бота + судья; botCostUsd = только ответы бота
// (по ним считается «1 000 таких диалогов»).
export const EvalRun = defineEntity({
  name: 'EvalRun',
  tableName: 'evalRun',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    model: p.string(),
    provider: p.string(),
    judgeModel: p.string(),
    source: p.string(),
    status: p.string(),
    passed: p.integer().default(0),
    total: p.integer().default(0),
    costUsd: p.double().$type<number>().default(0),
    botCostUsd: p.double().$type<number>().default(0),
    error: p.text().nullable(),
    startedAt: p.datetime().onCreate(() => new Date()),
    finishedAt: p.datetime().nullable(),
  },
})
export type IEvalRun = InferEntity<typeof EvalRun>
