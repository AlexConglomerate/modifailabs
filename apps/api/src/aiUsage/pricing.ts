// Цены моделей за 1M токенов в USD и расчёт стоимости вызова (как aiUsage/pricing.ts в Bany,
// цены сверены там 25.11.2026). Модели Claude по подписке (CLI) стоят 0.
export const PRICING: Record<string, { input: number; output: number }> = {
  'gpt-6-luna': { input: 0.1, output: 0.5 },
  'gpt-6.2-sol': { input: 2.0, output: 10.0 },
  'gpt-5.6-terra': { input: 2.0, output: 12.0 },
}

export interface AiUsageMetrics {
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export const estimateCost = ({ model, inputTokens, outputTokens }: {
  model: string
  inputTokens: number
  outputTokens: number
}): number => {
  const price = PRICING[model] ?? { input: 0, output: 0 }
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000
}

export const zeroUsage = ({ model }: { model: string }): AiUsageMetrics =>
  ({ model, inputTokens: 0, outputTokens: 0, costUsd: 0 })
