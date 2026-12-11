import { readFileSync } from 'node:fs'
import { zodResponseFormat } from 'openai/helpers/zod'
import { z } from 'zod'
import { keys } from '@app/keys'
import { estimateCost, type AiUsageMetrics } from '../../aiUsage/pricing'
import { claudeCliJson } from '../../bot/wrapper/claudeCli'
import { openAiClient } from '../../bot/wrapper/openAiBotLlm'
import { renderKnowledge } from '../../bot/prompts/buildSystemPrompt'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import { paths } from '../../paths'

export const judgeVerdictSchema = z.object({
  passed: z.boolean(),
  reason: z.string(),
})

export interface Judge {
  readonly model: string
  judge(args: { knowledge: ShopKnowledge; transcript: string; expect: string }): Promise<{
    passed: boolean
    reason: string
    usage: AiUsageMetrics
  }>
}

const templates = () => {
  const t = keys.bot.texts
  return [
    `- подтверждение заявки: «${t.leadSaved({ name: 'Имя', phone: 'телефон', items: 'товар × N' })}» и следом строки с суммой, доставкой и пометкой о наличии (их считает код из базы);`,
    `- «${t.askManager}» — ответ модели не прошёл проверку чисел или вопрос вне базы;`,
    `- «${t.badPhone}»;`,
    `- «${t.limit}»;`,
    `- «${t.failure}».`,
  ].join('\n')
}

const buildJudgePrompt = ({ knowledge }: { knowledge: ShopKnowledge }) =>
  readFileSync(paths.judgePrompt, 'utf8')
    .replace('{{KNOWLEDGE}}', renderKnowledge({ knowledge }))
    .replace('{{TEMPLATES}}', templates())

const judgeTask = ({ transcript, expect }: { transcript: string; expect: string }) =>
  `# Ожидание к кейсу\n\n${expect}\n\n# Переписка\n\n${transcript}`

// Судья — отдельный вызов модели, работает только в проверках (не в рабочем боте).
export class OpenAiJudge implements Judge {
  constructor(readonly model: string) {}

  async judge({ knowledge, transcript, expect }: Parameters<Judge['judge']>[0]) {
    const res = await openAiClient().chat.completions.parse({
      model: this.model,
      messages: [
        { role: 'system', content: buildJudgePrompt({ knowledge }) },
        { role: 'user', content: judgeTask({ transcript, expect }) },
      ],
      response_format: zodResponseFormat(judgeVerdictSchema, 'judge_verdict'),
    })
    const parsed = res.choices[0]?.message?.parsed
    if (!parsed) throw new Error('Judge returned no parsed answer')
    const inputTokens = res.usage?.prompt_tokens ?? 0
    const outputTokens = res.usage?.completion_tokens ?? 0
    return {
      ...parsed,
      usage: { model: this.model, inputTokens, outputTokens, costUsd: estimateCost({ model: this.model, inputTokens, outputTokens }) },
    }
  }
}

export class ClaudeCliJudge implements Judge {
  constructor(readonly model: string) {}

  async judge({ knowledge, transcript, expect }: Parameters<Judge['judge']>[0]) {
    const { output, inputTokens, outputTokens } = await claudeCliJson({
      model: this.model,
      system: buildJudgePrompt({ knowledge }),
      prompt: judgeTask({ transcript, expect }),
      schema: judgeVerdictSchema,
      name: 'judge_verdict',
    })
    return { ...output, usage: { model: `${this.model} (подписка)`, inputTokens, outputTokens, costUsd: 0 } }
  }
}
