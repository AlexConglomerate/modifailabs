import type { EntityManager } from '@mikro-orm/postgresql'
import { createInject } from '../../createInject'
import { AiUsage } from '../../aiUsage/_dbEntity/aiUsage.entity'
import { EvalResult } from '../_dbEntity/evalResult.entity'
import { EvalRun } from '../_dbEntity/evalRun.entity'

export class EvalRunRepoQuery {
  static inject = createInject(['em'])
  constructor(private em: EntityManager) {}

  runs({ limit }: { limit: number }) {
    return this.em.find(EvalRun, {}, { orderBy: { startedAt: 'desc' }, limit })
  }

  run({ id }: { id: string }) {
    return this.em.findOne(EvalRun, { id })
  }

  results({ runId }: { runId: string }) {
    return this.em.find(EvalResult, { runId }, { orderBy: { createdAt: 'asc' } })
  }

  /** Сколько потрачено прогонами с сайта за всё время (ответы бота + судья). */
  async siteSpentUsd() {
    const rows = await this.em.find(AiUsage, { evalSource: 'site' }, { fields: ['costUsd'] })
    return rows.reduce((acc, row) => acc + row.costUsd, 0)
  }

  /** Последний завершённый прогон этой модели на OpenAI — по нему оценивается следующий. */
  lastDoneRun({ model }: { model: string }) {
    return this.em.findOne(EvalRun, { model, provider: 'openai', status: 'done' }, { orderBy: { startedAt: 'desc' } })
  }
}
