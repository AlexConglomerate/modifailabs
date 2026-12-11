import type { MikroORM } from '@mikro-orm/postgresql'
import { ORPCError } from '@orpc/server'
import { keys } from '@app/keys'
import { createInject } from '../../createInject'
import { logger } from '../../logger'
import type { Realtime } from '../../realtime/realtimeHub'
import type { BotLlm } from '../../bot/ports'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import type { IEvalRun } from '../_dbEntity/evalRun.entity'
import { loadEvalCases } from '../_validation/cases'
import type { evalDto } from '../_validation/fields'
import type { EvalRunRepoQuery } from '../wrapper/evalRun.repo.query'
import { EvalRunRepository } from '../wrapper/evalRun.repo'
import { OpenAiJudge } from '../wrapper/judge'
import { evalRunState } from './evalRunState'
import { runEvalSuite } from './runEvalSuite'

type RunOut = typeof evalDto.run._output['run']

export const toRunDto = ({ run }: { run: IEvalRun }): RunOut => ({
  id: run.id,
  model: run.model,
  provider: run.provider,
  judgeModel: run.judgeModel,
  source: run.source,
  status: run.status as RunOut['status'],
  passed: run.passed,
  total: run.total,
  costUsd: run.costUsd,
  botCostUsd: run.botCostUsd,
  thousandDialogsUsd: run.total ? (run.botCostUsd / run.total) * keys.evals.dialogsForEstimate : 0,
  error: run.error ?? null,
  startedAt: run.startedAt,
  finishedAt: run.finishedAt ?? null,
})

/** Бюджет сайта и оценка прогона: по прошлому прогону этой модели, иначе по потолку из keys. */
export class EvalBudget {
  static inject = createInject(['EvalRunRepoQuery'])
  constructor(private query: EvalRunRepoQuery) {}

  async state() {
    const spentUsd = await this.query.siteSpentUsd()
    const limitUsd = keys.limits.siteEvalUsd
    return { limitUsd, spentUsd, remainingUsd: Math.max(0, limitUsd - spentUsd) }
  }

  async estimate({ model }: { model: string }) {
    const last = await this.query.lastFullRun({ model, judgeModel: keys.ai.models.judge, total: loadEvalCases().length })
    if (last) return last.costUsd
    return keys.evals.fallbackRunUsd[model] ?? keys.evals.fallbackRunUsdDefault
  }
}

export class GetEvalOverviewUseCase {
  static inject = createInject(['EvalRunRepoQuery', 'EvalBudget'])
  constructor(private query: EvalRunRepoQuery, private budget: EvalBudget) {}

  async execute(): Promise<typeof evalDto.overview._output> {
    const budget = await this.budget.state()
    const running = evalRunState.active()
    const locked = evalRunState.isLocked()
    const models = await Promise.all(keys.ai.evalModels.map(async (option) => {
      const estimateUsd = await this.budget.estimate({ model: option.id })
      return { ...option, estimateUsd, canRun: !locked && budget.remainingUsd >= estimateUsd }
    }))
    const runs = await this.query.runs({ limit: 30 })
    return {
      models,
      budget,
      runningRunId: running,
      cases: loadEvalCases().map(({ id, group, title }) => ({ id, group, title })),
      runs: runs.map((run) => toRunDto({ run })),
    }
  }
}

export class GetEvalRunUseCase {
  static inject = createInject(['EvalRunRepoQuery'])
  constructor(private query: EvalRunRepoQuery) {}

  async execute({ id }: typeof evalDto.runInput._output): Promise<typeof evalDto.run._output> {
    const run = await this.query.run({ id })
    if (!run) throw new ORPCError('NOT_FOUND', { message: 'Прогон не найден' })
    const results = await this.query.results({ runId: id })
    return {
      run: toRunDto({ run }),
      results: results.map((result) => ({
        caseId: result.caseId,
        group: result.group,
        title: result.title,
        expect: result.expect,
        transcript: result.transcript,
        sandbox: result.sandbox,
        passed: result.passed,
        checkFailures: result.checkFailures,
        judgePassed: result.judgePassed ?? null,
        judgeReason: result.judgeReason,
        costUsd: result.costUsd,
      })),
    }
  }
}

/** Запуск проверок с сайта: модель из keys.ai.evalModels, судья keys.ai.models.judge, песочница. */
export class StartEvalRunUseCase {
  static inject = createInject(['orm', 'realtime', 'EvalBudget', 'knowledge', 'evalLlm'])
  constructor(
    private orm: MikroORM,
    private realtime: Realtime,
    private budget: EvalBudget,
    private knowledge: ShopKnowledge,
    private llm: BotLlm,
  ) {}

  async execute({ model }: typeof evalDto.startInput._output): Promise<typeof evalDto.startOutput._output> {
    if (!keys.ai.evalModels.some((option) => option.id === model)) {
      throw new ORPCError('BAD_REQUEST', { message: 'Эту модель нельзя выбрать на сайте' })
    }
    if (!evalRunState.tryAcquire()) throw new ORPCError('CONFLICT', { message: 'Прогон уже идёт' })

    try {
      const [state, estimate] = await Promise.all([this.budget.state(), this.budget.estimate({ model })])
      if (state.remainingUsd < estimate) {
        throw new ORPCError('FORBIDDEN', { message: 'Бюджет на проверки исчерпан' })
      }
      const cases = loadEvalCases()
      const judge = new OpenAiJudge(keys.ai.models.judge)
      const em = this.orm.em.fork()
      const run = await new EvalRunRepository(em).createRun({ model, provider: 'openai', judgeModel: judge.model, source: 'site', total: cases.length })
      evalRunState.attach({ runId: run.id })

      // Прогон идёт в фоне: HTTP отвечает сразу, кейсы приходят по WebSocket.
      void runEvalSuite({ em, realtime: this.realtime, cases, llm: this.llm, provider: 'openai', model, judge, knowledge: this.knowledge, source: 'site', runId: run.id })
        .catch((error) => logger.error({ error, runId: run.id }, 'site eval crashed'))
        .finally(() => evalRunState.release())
      return { runId: run.id }
    } catch (error) {
      evalRunState.release()
      throw error
    }
  }
}
