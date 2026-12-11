import type { BotAnswer } from '../src/bot/_validation/fields'
import type { BotLlm } from '../src/bot/ports'

const base: BotAnswer = { reply: 'Чем могу помочь?', mood: 'ok', escalate: 'none', intent: 'none', items: [], name: null, phone: null }

/** Модель-заглушка: ответ строится по тексту сообщения скриптом теста. */
export const scriptedLlm = ({ script }: { script: (args: { message: string }) => Partial<BotAnswer> }) => {
  const calls: string[] = []
  const llm: BotLlm = {
    async answer({ model, message }) {
      calls.push(message)
      return { answer: { ...base, ...script({ message }) }, usage: { model, inputTokens: 1000, outputTokens: 100, costUsd: 0.0002 } }
    },
  }
  return { llm, calls }
}
