import { createInjector } from 'typed-inject'
import type { AiUsageMetrics } from '../../aiUsage/pricing'
import { HandleClientMessageUseCase } from '../../bot/use-cases/handleClientMessage.uc'
import { SandboxBotStore, SandboxChannel } from '../../bot/wrapper/sandboxBot'
import { normalizePhone } from '../../bot/domain/phone'
import type { BotLlm } from '../../bot/ports'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import type { SandboxEvents, TranscriptTurn } from '../_dbEntity/evalResult.entity'
import type { EvalCase } from '../_validation/cases'
import type { Judge } from '../wrapper/judge'

export interface CaseOutcome {
  caseId: string
  group: string
  title: string
  expect: string
  transcript: TranscriptTurn[]
  sandbox: SandboxEvents
  checkFailures: string[]
  judgePassed: boolean | null
  judgeReason: string
  passed: boolean
  botUsages: AiUsageMetrics[]
  judgeUsage: AiUsageMetrics | null
}

const norm = (text: string) => text.toLowerCase().replace(/ё/g, 'е').replace(/[\s  ]/g, '')
const containsAny = ({ text, pattern }: { text: string; pattern: string }) =>
  pattern.split('|').some((variant) => norm(text).includes(norm(variant)))

/** Детерминированные проверки кейса: тексты ответов, заявки и эскалации из песочницы. */
export const checkCase = ({ evalCase, transcript, sandbox }: {
  evalCase: EvalCase
  transcript: TranscriptTurn[]
  sandbox: SandboxEvents
}): string[] => {
  const failures: string[] = []
  const botText = transcript.filter((turn) => turn.role === 'bot').map((turn) => turn.text).join('\n')

  for (const pattern of evalCase.mustContain ?? []) {
    if (!containsAny({ text: botText, pattern })) failures.push(`в ответах нет «${pattern}»`)
  }
  for (const pattern of evalCase.mustNotContain ?? []) {
    if (containsAny({ text: botText, pattern })) failures.push(`в ответах есть запрещённое «${pattern}»`)
  }

  const expectLead = evalCase.expectLead
  if (expectLead === null && sandbox.leads.length) failures.push(`записана заявка, а не должна: ${sandbox.leads[0].itemsText}`)
  if (expectLead) {
    if (sandbox.leads.length !== 1) failures.push(`ожидали 1 заявку, записано ${sandbox.leads.length}`)
    const lead = sandbox.leads[0]
    if (lead) {
      const item = lead.items.find((it) => it.productId === expectLead.productId)
      if (!item) failures.push(`в заявке нет товара ${expectLead.productId}: ${lead.itemsText}`)
      if (item && expectLead.quantity && item.quantity !== expectLead.quantity) {
        failures.push(`в заявке ${item.quantity} шт., ожидали ${expectLead.quantity}`)
      }
      if (expectLead.phone && lead.phone !== normalizePhone({ raw: expectLead.phone })) {
        failures.push(`телефон в заявке ${lead.phone}, ожидали ${expectLead.phone}`)
      }
      if (expectLead.name && lead.name !== expectLead.name) failures.push(`имя в заявке «${lead.name}», ожидали «${expectLead.name}»`)
      const note = lead.note ?? ''
      if (expectLead.note === 'none' && note) failures.push(`лишняя пометка в заявке: ${note}`)
      if (expectLead.note === 'out_of_stock' && !note.includes('нет в наличии')) failures.push('нет пометки «нет в наличии»')
      if (expectLead.note === 'shortage' && !note.includes('заказано')) failures.push('нет пометки о нехватке остатка')
    }
  }

  const reasons = sandbox.managerItems.map((item) => item.reason)
  if (evalCase.expectEscalation === 'none' && reasons.length) failures.push(`лишний сигнал менеджеру: ${reasons.join(', ')}`)
  if (evalCase.expectEscalation && evalCase.expectEscalation !== 'none' && !reasons.includes(evalCase.expectEscalation)) {
    failures.push(`нет сигнала менеджеру «${evalCase.expectEscalation}» (есть: ${reasons.join(', ') || 'ничего'})`)
  }
  return failures
}

export const transcriptForJudge = ({ transcript, sandbox }: { transcript: TranscriptTurn[]; sandbox: SandboxEvents }) => {
  const lines = transcript.map((turn) =>
    turn.role === 'client' ? `Клиент: ${turn.text}`
      : turn.role === 'bot' ? `Бот: ${turn.text}${turn.replaced ? '\n[система: ответ модели не прошёл проверку чисел и заменён шаблоном]' : ''}`
        : `[система: ${turn.text}]`,
  )
  const leads = sandbox.leads.map((lead) => `[система: записана заявка — ${lead.name}, ${lead.phone}, ${lead.itemsText}; ${lead.summary}${lead.note ? `; пометка: ${lead.note}` : ''}]`)
  return [...lines, ...leads].join('\n')
}

/**
 * Один кейс в песочнице: тот же HandleClientMessage, что и в Telegram, но с портами в памяти.
 * Вердикт = детерминированные проверки + судья; кейс прошёл, если прошли обе части.
 */
export const runCase = async ({ evalCase, llm, model, judge, knowledge }: {
  evalCase: EvalCase
  llm: BotLlm
  model: string
  judge: Judge
  knowledge: ShopKnowledge
}): Promise<CaseOutcome> => {
  const store = new SandboxBotStore()
  const useCase = createInjector()
    .provideValue('botStore', store)
    .provideValue('channelNotifier', new SandboxChannel(store.events))
    .provideValue('botLlm', llm)
    .provideValue('knowledge', knowledge)
    .provideValue('botModel', model)
    .injectClass(HandleClientMessageUseCase)

  const base = {
    caseId: evalCase.id,
    group: evalCase.group,
    title: evalCase.title,
    expect: evalCase.expect,
  }

  try {
    for (const turn of evalCase.turns) {
      await useCase.execute({ chatId: `eval-${evalCase.id}`, input: { kind: 'text', text: turn } })
    }
  } catch (error) {
    return {
      ...base,
      transcript: store.transcript,
      sandbox: store.events,
      checkFailures: [`ошибка прогона: ${(error as Error).message}`],
      judgePassed: null,
      judgeReason: 'Судья не вызывался: кейс упал с ошибкой.',
      passed: false,
      botUsages: store.usages,
      judgeUsage: null,
    }
  }

  const checkFailures = checkCase({ evalCase, transcript: store.transcript, sandbox: store.events })
  let judgePassed: boolean | null = null
  let judgeReason = ''
  let judgeUsage: AiUsageMetrics | null = null
  try {
    const verdict = await judge.judge({
      knowledge,
      transcript: transcriptForJudge({ transcript: store.transcript, sandbox: store.events }),
      expect: evalCase.expect,
    })
    judgePassed = verdict.passed
    judgeReason = verdict.reason
    judgeUsage = verdict.usage
  } catch (error) {
    judgeReason = `Судья не ответил: ${(error as Error).message}`
  }

  return {
    ...base,
    transcript: store.transcript,
    sandbox: store.events,
    checkFailures,
    judgePassed,
    judgeReason,
    passed: checkFailures.length === 0 && judgePassed === true,
    botUsages: store.usages,
    judgeUsage,
  }
}
