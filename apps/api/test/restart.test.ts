import { describe, expect, it } from 'vitest'
import { keys } from '@app/keys'
import type { BotLlm, LlmMessage } from '../src/bot/ports'
import { sandboxUseCase } from './useCase'

/** Модель-заглушка, которая запоминает историю и справку о черновике каждого вызова. */
const recordingLlm = () => {
  const calls: { history: LlmMessage[]; state: string }[] = []
  const llm: BotLlm = {
    async answer({ model, history, state, message }) {
      calls.push({ history, state })
      const buy = /купить/i.test(message)
      return {
        answer: {
          reply: buy ? 'Как вас зовут?' : 'Чем могу помочь?',
          mood: 'ok',
          escalate: 'none',
          intent: buy ? 'buy' : 'none',
          items: buy ? [{ productId: 'z5', quantity: null }] : [],
          name: null,
          phone: null,
        },
        usage: { model, inputTokens: 1000, outputTokens: 100, costUsd: 0.0002 },
      }
    },
  }
  return { llm, calls }
}

describe('/start — разговор заново', () => {
  it('черновик заявки и прошлая переписка не уходят в модель', async () => {
    const { llm, calls } = recordingLlm()
    const { store, useCase, say } = sandboxUseCase({ llm })

    await say('Хочу купить Z5')
    expect(store.draft.active).toBe(true)

    const restart = await useCase.execute({ chatId: 'test', input: { kind: 'start' } })
    expect(restart.reply).toBe(keys.bot.texts.start)
    expect(store.draft.active).toBe(false)

    await say('Привет')
    const last = calls.at(-1)!
    expect(last.history.map((m) => m.text)).toEqual(['/start', keys.bot.texts.start])
    expect(last.state).toContain('не оформляет покупку')
  })

  it('переписка сохраняется, в диалоге видна граница', async () => {
    const { llm } = recordingLlm()
    const { store, useCase, say } = sandboxUseCase({ llm })

    await say('Сколько стоит Z5?')
    await useCase.execute({ chatId: 'test', input: { kind: 'start' } })

    expect(store.transcript.map((t) => t.text)).toEqual([
      'Сколько стоит Z5?',
      'Чем могу помочь?',
      '/start',
      'разговор начат заново',
      keys.bot.texts.start,
    ])
  })

  it('первый /start в новом чате — без пометки о сбросе', async () => {
    const { llm } = recordingLlm()
    const { store, useCase } = sandboxUseCase({ llm })

    await useCase.execute({ chatId: 'test', input: { kind: 'start' } })
    expect(store.transcript.map((t) => t.role)).toEqual(['client', 'bot'])
  })
})
