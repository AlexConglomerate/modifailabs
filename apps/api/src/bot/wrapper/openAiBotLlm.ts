import OpenAI from 'openai'
import { zodResponseFormat } from 'openai/helpers/zod'
import { keys } from '@app/keys'
import { env } from '../../env'
import { estimateCost } from '../../aiUsage/pricing'
import { botAnswerSchema } from '../_validation/fields'
import type { BotLlm } from '../ports'

let client: OpenAI | null = null
export const openAiClient = () =>
  (client ??= new OpenAI({ apiKey: env.TOKEN_OPEN_AI, timeout: keys.ai.timeoutMs, maxRetries: 1 }))

// Ответ бота через OpenAI structured outputs: схема держит закрытые списки (mood, escalate,
// intent), так что код получает поля, а не текст, который надо разбирать.
export class OpenAiBotLlm implements BotLlm {
  async answer({ model, system, history, state, message }: Parameters<BotLlm['answer']>[0]): ReturnType<BotLlm['answer']> {
    const res = await openAiClient().chat.completions.parse({
      model,
      messages: [
        { role: 'system', content: system },
        ...history.map((item) => ({ role: item.role === 'client' ? ('user' as const) : ('assistant' as const), content: item.text })),
        { role: 'system', content: state },
        { role: 'user', content: message },
      ],
      response_format: zodResponseFormat(botAnswerSchema, 'bot_answer'),
    })
    const parsed = res.choices[0]?.message?.parsed
    if (!parsed) throw new Error(`Model returned no parsed answer (finish: ${res.choices[0]?.finish_reason})`)
    const inputTokens = res.usage?.prompt_tokens ?? 0
    const outputTokens = res.usage?.completion_tokens ?? 0
    return { answer: parsed, usage: { model, inputTokens, outputTokens, costUsd: estimateCost({ model, inputTokens, outputTokens }) } }
  }
}
