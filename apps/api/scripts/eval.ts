// CLI проверок для разработки:
//   pnpm eval --provider=<openai|claude> --model=<id> [--judge=<id>] [--group=…] [--case=id1,id2]
// Печатает таблицу ✓/× с причинами и стоимостью и пишет прогон в БД с source: 'cli'.
// В бюджет сайта CLI не входит. Провайдер claude — `claude -p` по подписке (haiku | sonnet),
// стоимость 0; судья для него по умолчанию тоже claude (sonnet).
import { formatKgs, formatUsd, keys } from '@app/keys'
import { initOrm } from '../src/db'
import { shopKnowledge } from '../src/knowledge/shopKnowledge'
import { silentRealtime } from '../src/realtime/realtimeHub'
import { ClaudeCliBotLlm } from '../src/bot/wrapper/claudeCliBotLlm'
import { OpenAiBotLlm } from '../src/bot/wrapper/openAiBotLlm'
import { loadEvalCases } from '../src/evals/_validation/cases'
import { ClaudeCliJudge, OpenAiJudge, type Judge } from '../src/evals/wrapper/judge'
import { runEvalSuite } from '../src/evals/use-cases/runEvalSuite'
import { toRunDto } from '../src/evals/use-cases/siteEvals.uc'

const args = Object.fromEntries(
  process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
    const [key, ...rest] = arg.slice(2).split('=')
    return [key, rest.join('=') || 'true']
  }),
)

const provider = (args.provider ?? 'claude') as 'openai' | 'claude'
if (provider !== 'openai' && provider !== 'claude') throw new Error('--provider=openai|claude')
const model = args.model ?? (provider === 'claude' ? 'haiku' : keys.ai.models.bot)
const judgeModel = args.judge ?? (provider === 'claude' ? 'sonnet' : keys.ai.models.judge)
const isClaude = (id: string) => ['haiku', 'sonnet', 'opus'].includes(id) || id.startsWith('claude')
if (isClaude(model) && provider !== 'claude') throw new Error('Claude-модель — только с --provider=claude')
const judge: Judge = isClaude(judgeModel) ? new ClaudeCliJudge(judgeModel) : new OpenAiJudge(judgeModel)

const caseIds = args.case ? new Set(args.case.split(',')) : null
const cases = loadEvalCases().filter((item) =>
  (!args.group || item.group.toLowerCase().includes(args.group.toLowerCase())) && (!caseIds || caseIds.has(item.id)))
if (!cases.length) throw new Error('Нет кейсов под фильтр')

console.log(`\nПрогон: ${cases.length} кейсов · модель ${model} (${provider}) · судья ${judgeModel}\n`)

const orm = await initOrm()
try {
  const { run, outcomes } = await runEvalSuite({
    em: orm.em.fork(),
    realtime: silentRealtime,
    cases,
    llm: provider === 'claude' ? new ClaudeCliBotLlm() : new OpenAiBotLlm(),
    provider,
    model,
    judge,
    knowledge: shopKnowledge(),
    source: 'cli',
    onCase: ({ outcome }) => process.stdout.write(outcome.passed ? '✓' : '×'),
  })
  console.log('\n')

  for (const outcome of outcomes) {
    const mark = outcome.passed ? '✓' : '×'
    console.log(`${mark} [${outcome.group}] ${outcome.title} (${outcome.caseId})`)
    if (!outcome.passed || args.verbose) {
      for (const turn of outcome.transcript) {
        const who = turn.role === 'client' ? '  клиент:' : turn.role === 'bot' ? '  бот:   ' : '  ·'
        console.log(`${who} ${turn.text.replace(/\n/g, ' / ')}${turn.replaced ? '  [заменён проверкой чисел]' : ''}`)
      }
      for (const failure of outcome.checkFailures) console.log(`  ✗ проверка: ${failure}`)
      console.log(`  судья: ${outcome.judgePassed === null ? '—' : outcome.judgePassed ? 'да' : 'нет'} — ${outcome.judgeReason}`)
    }
  }

  const dto = toRunDto({ run })
  console.log(`\nИтог: ${dto.passed} из ${dto.total} прошли · статус ${dto.status}${dto.error ? ` (${dto.error})` : ''}`)
  console.log(`Стоимость прогона: ${formatUsd({ value: dto.costUsd })} ≈ ${formatKgs({ usd: dto.costUsd })} (ответы бота ${formatUsd({ value: dto.botCostUsd })})`)
  console.log(`1 000 таких диалогов ≈ ${formatUsd({ value: dto.thousandDialogsUsd })} ≈ ${formatKgs({ usd: dto.thousandDialogsUsd })}`)
  console.log(`Прогон в БД: ${run.id}\n`)
} finally {
  await orm.close()
}
