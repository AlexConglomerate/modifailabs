import { resolve } from 'node:path'

// Корень репозитория: отсюда читаются knowledge/shop.json, evals/cases.json и статика web.
export const repoRoot = resolve(import.meta.dirname, '../../..')

export const paths = {
  knowledge: resolve(repoRoot, 'knowledge/shop.json'),
  evalCases: resolve(repoRoot, 'evals/cases.json'),
  webDist: resolve(repoRoot, 'apps/web/dist'),
  systemPrompt: resolve(import.meta.dirname, 'bot/prompts/system.md'),
  judgePrompt: resolve(import.meta.dirname, 'evals/prompts/judge.md'),
}
