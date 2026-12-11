import { describe, expect, it } from 'vitest'
import { ORPCError } from '@orpc/server'
import { keys } from '@app/keys'
import { StartEvalRunUseCase } from '../src/evals/use-cases/siteEvals.uc'
import { evalRunState } from '../src/evals/use-cases/evalRunState'
import { silentRealtime } from '../src/realtime/realtimeHub'
import { loadShopKnowledge } from '../src/knowledge/shopKnowledge'
import { scriptedLlm } from './fakeLlm'
import { sandboxUseCase } from './useCase'

const quiet = { clientMessages: 0, chatUsd: 0, botUsd: 0 }

describe('лимиты бота', () => {
  it.each([
    ['сообщений в день на аккаунт', { ...quiet, clientMessages: keys.limits.messagesPerDayPerChat }],
    ['$ в день на аккаунт', { ...quiet, chatUsd: keys.limits.usdPerDayPerChat }],
    ['общий потолок $ бота', { ...quiet, botUsd: keys.limits.usdPerDayBot }],
  ])('%s → шаблон без вызова модели', async (_name, today) => {
    const { llm, calls } = scriptedLlm({ script: () => ({}) })
    const { say } = sandboxUseCase({ llm, today })
    const result = await say('Сколько стоит Z5?')
    expect(result.limited).toBe(true)
    expect(result.reply).toBe(keys.bot.texts.limit)
    expect(calls).toHaveLength(0)
  })

  it('под лимитом модель вызывается', async () => {
    const { llm, calls } = scriptedLlm({ script: () => ({ reply: 'Z5 стоит 24 900 сом.' }) })
    const { say } = sandboxUseCase({ llm, today: { ...quiet, clientMessages: keys.limits.messagesPerDayPerChat - 1 } })
    expect((await say('Сколько стоит Z5?')).reply).toBe('Z5 стоит 24 900 сом.')
    expect(calls).toHaveLength(1)
  })
})

describe('бюджет проверок с сайта', () => {
  const startUseCase = ({ remainingUsd, estimateUsd }: { remainingUsd: number; estimateUsd: number }) =>
    new StartEvalRunUseCase(
      {} as never,
      silentRealtime,
      {
        state: async () => ({ limitUsd: keys.limits.siteEvalUsd, spentUsd: keys.limits.siteEvalUsd - remainingUsd, remainingUsd }),
        estimate: async () => estimateUsd,
      } as never,
      loadShopKnowledge(),
      scriptedLlm({ script: () => ({}) }).llm,
    )

  it('не хватает бюджета → отказ «Бюджет на проверки исчерпан»', async () => {
    const error = await startUseCase({ remainingUsd: 0.1, estimateUsd: 0.2 }).execute({ model: 'gpt-6-luna' }).catch((e) => e)
    expect(error).toBeInstanceOf(ORPCError)
    expect(error.message).toBe('Бюджет на проверки исчерпан')
    expect(evalRunState.isLocked()).toBe(false)
  })

  it('прогон уже идёт → отказ «Прогон уже идёт»', async () => {
    expect(evalRunState.tryAcquire()).toBe(true)
    try {
      const error = await startUseCase({ remainingUsd: 1, estimateUsd: 0.2 }).execute({ model: 'gpt-6-luna' }).catch((e) => e)
      expect(error.code).toBe('CONFLICT')
      expect(error.message).toBe('Прогон уже идёт')
    } finally {
      evalRunState.release()
    }
  })

  it('модель не из списка сайта → отказ', async () => {
    const error = await startUseCase({ remainingUsd: 1, estimateUsd: 0.2 }).execute({ model: 'gpt-6-astra' }).catch((e) => e)
    expect(error.code).toBe('BAD_REQUEST')
  })
})
