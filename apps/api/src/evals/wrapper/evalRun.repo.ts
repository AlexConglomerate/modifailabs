import type { EntityManager } from '@mikro-orm/postgresql'
import type { AiUsageMetrics } from '../../aiUsage/pricing'
import { AiUsage } from '../../aiUsage/_dbEntity/aiUsage.entity'
import { EvalResult } from '../_dbEntity/evalResult.entity'
import { EvalRun } from '../_dbEntity/evalRun.entity'
import type { CaseOutcome } from '../use-cases/runCase'

// Запись прогонов. Живёт дольше HTTP-запроса (прогон идёт в фоне), поэтому em — свой форк.
export class EvalRunRepository {
  // Кейсы идут параллельно, а один EntityManager не любит одновременных flush — пишем по очереди.
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private em: EntityManager) {}

  private serial<T>({ task }: { task: () => Promise<T> }): Promise<T> {
    const next = this.queue.then(task, task)
    this.queue = next.catch(() => undefined)
    return next
  }

  async createRun(args: { model: string; provider: string; judgeModel: string; source: 'site' | 'cli'; total: number }) {
    const run = this.em.create(EvalRun, { ...args, status: 'running', passed: 0 })
    await this.em.flush()
    return run
  }

  saveOutcome(args: { runId: string; source: 'site' | 'cli'; outcome: CaseOutcome }) {
    return this.serial({ task: () => this.writeOutcome(args) })
  }

  private async writeOutcome({ runId, source, outcome }: { runId: string; source: 'site' | 'cli'; outcome: CaseOutcome }) {
    const botCostUsd = outcome.botUsages.reduce((acc, usage) => acc + usage.costUsd, 0)
    const costUsd = botCostUsd + (outcome.judgeUsage?.costUsd ?? 0)
    this.em.create(EvalResult, {
      runId,
      caseId: outcome.caseId,
      group: outcome.group,
      title: outcome.title,
      expect: outcome.expect,
      transcript: outcome.transcript,
      sandbox: outcome.sandbox,
      passed: outcome.passed,
      checkFailures: outcome.checkFailures,
      judgePassed: outcome.judgePassed,
      judgeReason: outcome.judgeReason,
      costUsd,
      botCostUsd,
    })
    const usage = (scenario: string, item: AiUsageMetrics) =>
      this.em.create(AiUsage, { scenario, chatId: null, runId, evalSource: source, ...item })
    outcome.botUsages.forEach((item) => usage('eval_bot', item))
    if (outcome.judgeUsage) usage('judge', outcome.judgeUsage)

    const run = await this.em.findOneOrFail(EvalRun, { id: runId })
    run.passed += outcome.passed ? 1 : 0
    run.costUsd += costUsd
    run.botCostUsd += botCostUsd
    await this.em.flush()
  }

  async finishRun({ runId, error }: { runId: string; error?: string }) {
    const run = await this.em.findOneOrFail(EvalRun, { id: runId })
    run.status = error ? 'failed' : 'done'
    run.error = error ?? null
    run.finishedAt = new Date()
    await this.em.flush()
    return run
  }

  /** После перезапуска сервиса «идущие» прогоны уже не идут. */
  async failStaleRuns() {
    const stale = await this.em.find(EvalRun, { status: 'running' })
    for (const run of stale) {
      run.status = 'failed'
      run.error = 'Сервис перезапустился во время прогона'
      run.finishedAt = new Date()
    }
    await this.em.flush()
  }
}
