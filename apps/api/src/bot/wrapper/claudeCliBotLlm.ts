import { botAnswerSchema } from '../_validation/fields'
import type { BotLlm } from '../ports'
import { claudeCliJson } from './claudeCli'

// Тот же ответ бота, но через `claude -p` (haiku | sonnet) — для доводки промпта по подписке.
// История диалога уходит текстом в одном промпте: у CLI нет многоходового формата.
export class ClaudeCliBotLlm implements BotLlm {
  async answer({ model, system, history, state, message }: Parameters<BotLlm['answer']>[0]) {
    const transcript = history.length
      ? history.map((item) => `${item.role === 'client' ? 'Клиент' : 'Бот'}: ${item.text}`).join('\n')
      : '(сообщений ещё не было)'
    const prompt = [
      'Переписка до этого момента:',
      transcript,
      '',
      state,
      '',
      'Новое сообщение клиента (ответь на него):',
      message,
    ].join('\n')
    const { output, inputTokens, outputTokens } = await claudeCliJson({ model, system, prompt, schema: botAnswerSchema, name: 'bot_answer' })
    return { answer: output, usage: { model: `${model} (подписка)`, inputTokens, outputTokens, costUsd: 0 } }
  }
}
