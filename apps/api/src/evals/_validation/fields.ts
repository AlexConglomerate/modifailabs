import { z } from 'zod'

export const evalRunFields = z.object({
  id: z.string(),
  model: z.string(),
  provider: z.string(),
  judgeModel: z.string(),
  source: z.string(),
  status: z.enum(['running', 'done', 'failed']),
  passed: z.number(),
  total: z.number(),
  costUsd: z.number(),
  botCostUsd: z.number(),
  /** Стоимость 1 000 таких диалогов: только ответы бота / число кейсов × 1000. */
  thousandDialogsUsd: z.number(),
  error: z.string().nullable(),
  startedAt: z.date(),
  finishedAt: z.date().nullable(),
})

export const evalResultFields = z.object({
  caseId: z.string(),
  group: z.string(),
  title: z.string(),
  expect: z.string(),
  transcript: z.array(z.object({ role: z.enum(['client', 'bot', 'event']), text: z.string(), replaced: z.boolean().optional() })),
  sandbox: z.object({
    leads: z.array(z.object({ itemsText: z.string(), name: z.string(), phone: z.string(), note: z.string().nullable(), summary: z.string() })),
    managerItems: z.array(z.object({ reason: z.string(), quote: z.string() })),
    channelPosts: z.array(z.object({ kind: z.string(), text: z.string() })),
  }),
  passed: z.boolean(),
  checkFailures: z.array(z.string()),
  judgePassed: z.boolean().nullable(),
  judgeReason: z.string(),
  costUsd: z.number(),
})

export const evalDto = {
  overview: z.object({
    models: z.array(z.object({
      id: z.string(),
      label: z.string(),
      hint: z.string(),
      estimateUsd: z.number(),
      canRun: z.boolean(),
    })),
    budget: z.object({ limitUsd: z.number(), spentUsd: z.number(), remainingUsd: z.number() }),
    runningRunId: z.string().nullable(),
    cases: z.array(z.object({ id: z.string(), group: z.string(), title: z.string() })),
    runs: z.array(evalRunFields),
  }),
  startInput: z.object({ model: z.string() }),
  startOutput: z.object({ runId: z.string() }),
  runInput: z.object({ id: z.string().uuid() }),
  run: z.object({ run: evalRunFields, results: z.array(evalResultFields) }),
}
