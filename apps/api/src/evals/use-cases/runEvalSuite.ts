import type { EntityManager } from '@mikro-orm/postgresql'
import { keys, serverEvent } from '@app/keys'
import { logger } from '../../logger'
import { mapWithConcurrency } from '../../mapWithConcurrency'
import type { Realtime } from '../../realtime/realtimeHub'
import type { BotLlm } from '../../bot/ports'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import type { EvalCase } from '../_validation/cases'
import type { Judge } from '../wrapper/judge'
import { EvalRunRepository } from '../wrapper/evalRun.repo'
import { runCase, type CaseOutcome } from './runCase'

/**
 * Прогон набора кейсов: параллельно (keys.evals.concurrency), каждый кейс сразу пишется в БД
 * и в realtime (кейс загорается ✓ или × на странице проверок). Общий для сайта и CLI.
 */
export const runEvalSuite = async ({ em, realtime, cases, llm, provider, model, judge, knowledge, source, runId, onCase }: {
  em: EntityManager
  realtime: Realtime
  cases: EvalCase[]
  llm: BotLlm
  provider: 'openai' | 'claude'
  model: string
  judge: Judge
  knowledge: ShopKnowledge
  source: 'site' | 'cli'
  /** Прогон уже создан (сайт создаёт его до ответа на запрос). */
  runId?: string
  onCase?: (args: { outcome: CaseOutcome }) => void
}) => {
  const repo = new EvalRunRepository(em)
  const id = runId ?? (await repo.createRun({ model, provider, judgeModel: judge.model, source, total: cases.length })).id

  try {
    const outcomes = await mapWithConcurrency({
      items: cases,
      limit: keys.evals.concurrency,
      task: async ({ item }) => {
        const outcome = await runCase({ evalCase: item, llm, model, judge, knowledge })
        await repo.saveOutcome({ runId: id, source, outcome })
        realtime.broadcast({ event: serverEvent({ type: 'eval:case', payload: { runId: id, caseId: item.id, passed: outcome.passed } }) })
        onCase?.({ outcome })
        return outcome
      },
    })
    const run = await repo.finishRun({ runId: id })
    return { run, outcomes }
  } catch (error) {
    logger.error({ error, runId: id }, 'eval run failed')
    const run = await repo.finishRun({ runId: id, error: (error as Error).message })
    return { run, outcomes: [] as CaseOutcome[] }
  } finally {
    realtime.broadcast({ event: serverEvent({ type: 'eval:done', payload: { runId: id } }) })
  }
}
