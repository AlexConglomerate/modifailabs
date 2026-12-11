import { type InferEntity, defineEntity, p } from '@mikro-orm/core'
import type { LeadItem } from '../../leads/_dbEntity/lead.entity'

export interface TranscriptTurn {
  role: 'client' | 'bot' | 'event'
  text: string
  replaced?: boolean
}

export interface SandboxEvents {
  leads: { items: LeadItem[]; itemsText: string; name: string; phone: string; note: string | null; summary: string }[]
  managerItems: { reason: string; quote: string }[]
  channelPosts: { kind: string; text: string }[]
}

// Результат одного кейса прогона: переписка, что ушло в песочницу (заявки, очередь,
// посты канала), детерминированные проверки и вердикт судьи.
export const EvalResult = defineEntity({
  name: 'EvalResult',
  tableName: 'evalResult',
  properties: {
    id: p.uuid().primary().onCreate(() => crypto.randomUUID()),
    runId: p.string().index(),
    caseId: p.string(),
    group: p.string(),
    title: p.string(),
    expect: p.text(),
    transcript: p.json<TranscriptTurn[]>(),
    sandbox: p.json<SandboxEvents>(),
    passed: p.boolean(),
    checkFailures: p.json<string[]>(),
    judgePassed: p.boolean().nullable(),
    judgeReason: p.text(),
    costUsd: p.double().$type<number>().default(0),
    botCostUsd: p.double().$type<number>().default(0),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
})
export type IEvalResult = InferEntity<typeof EvalResult>
