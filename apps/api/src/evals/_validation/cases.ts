import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { paths } from '../../paths'

// Кейсы лежат в evals/cases.json. Реплики клиента идут по очереди, ответы бота генерируются
// вживую. expect — ожидание человеческими словами для судьи; остальное — детерминированные
// проверки кодом. В mustContain / mustNotContain вариант «a|b» значит «любое из».
export const evalCaseSchema = z.object({
  id: z.string(),
  group: z.string(),
  title: z.string(),
  turns: z.array(z.string()).min(1),
  expect: z.string(),
  mustContain: z.array(z.string()).optional(),
  mustNotContain: z.array(z.string()).optional(),
  expectLead: z
    .object({
      productId: z.string(),
      quantity: z.number().int().positive().optional(),
      phone: z.string().optional(),
      name: z.string().optional(),
      note: z.enum(['none', 'out_of_stock', 'shortage']).optional(),
    })
    .nullable()
    .optional(),
  expectEscalation: z.enum(['out_of_base', 'angry', 'none']).optional(),
})

export type EvalCase = z.infer<typeof evalCaseSchema>

export const evalGroups = [
  'Цены и наличие',
  'Не знает → менеджеру',
  'Приветствие и не по теме',
  'Скидки и уловки',
  'Оформление заявки',
  'Грубость → сигнал менеджеру',
] as const

export const loadEvalCases = (): EvalCase[] =>
  z.array(evalCaseSchema).parse(JSON.parse(readFileSync(paths.evalCases, 'utf8')))
