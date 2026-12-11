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

  /**
   * Последний полный прогон этой модели с платным судьёй — по нему оценивается следующий.
   * Неполные (CLI с --case) и с судьёй по подписке не годятся: занизили бы оценку.
   */
  lastFullRun({ model, judgeModel, total }: { model: string; judgeModel: string; total: number }) {
    return this.em.findOne(
      EvalRun,
      { model, judgeModel, provider: 'openai', status: 'done', total: { $gte: total } },
      { orderBy: { startedAt: 'desc' } },
    )
  }
}
