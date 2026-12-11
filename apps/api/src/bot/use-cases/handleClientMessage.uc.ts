import { keys } from '@app/keys'
import { createInject } from '../../createInject'
import { logger } from '../../logger'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import type { AiUsageMetrics } from '../../aiUsage/pricing'
import { emptyDraft, type BotAnswer, type EscalationReason, type LeadDraft } from '../_validation/fields'
import { applyExtraction, draftOrderItems } from '../domain/leadDraft'
import { checkNumbers } from '../domain/numberGuard'
import { computeOrder } from '../domain/order'
import { buildSystemPrompt, describeDraft } from '../prompts/buildSystemPrompt'
import type { BotLlm, BotStore, ChannelNotifier } from '../ports'

const texts = keys.bot.texts

export type ClientInput =
  | { kind: 'text'; text: string }
  | { kind: 'start' }
  | { kind: 'non_text' }

export interface HandleResult {
  reply: string
  leadId: string | null
  escalation: EscalationReason | null
  /** Ответ модели не прошёл проверку чисел и заменён шаблоном. */
  replaced: boolean
  limited: boolean
  usage: AiUsageMetrics | null
}

const quote = ({ text }: { text: string }) =>
  text.length > keys.bot.quoteChars ? `${text.slice(0, keys.bot.quoteChars)}…` : text

/**
 * Ядро бота: одно сообщение клиента → ответ и события (заявка, эскалация, расход).
 * Вызывают Telegram-адаптер и прогон проверок; разница только в портах (store, канал, LLM).
 * Модель вызывается один раз и возвращает структурированный ответ; писать ли заявку,
 * какие числа можно отправить и что уходит менеджеру — решает код.
 */
export class HandleClientMessageUseCase {
  static inject = createInject(['botStore', 'channelNotifier', 'botLlm', 'knowledge', 'botModel'])

  constructor(
    private store: BotStore,
    private channel: ChannelNotifier,
    private llm: BotLlm,
    private knowledge: ShopKnowledge,
    private model: string,
  ) {}

  async execute({ chatId, input }: { chatId: string; input: ClientInput }): Promise<HandleResult> {
    if (input.kind === 'start') return this.restart({ chatId })
    if (input.kind === 'non_text') {
      return this.templateReply({ chatId, clientText: '[не текст]', reply: texts.onlyText })
    }

    const text = input.text.trim().slice(0, keys.bot.maxInputChars)
    const context = await this.store.loadContext({ chatId, historyLimit: keys.bot.historyMessages })

    if (await this.overLimit({ chatId })) {
      const result = await this.templateReply({ chatId, clientText: text, reply: texts.limit })
      return { ...result, limited: true }
    }
    await this.store.addMessage({ chatId, message: { role: 'client', text } })

    let answer: BotAnswer
    let usage: AiUsageMetrics
    try {
      ;({ answer, usage } = await this.llm.answer({
        model: this.model,
        system: buildSystemPrompt({ knowledge: this.knowledge }),
        history: context.history,
        state: describeDraft({ draft: context.draft, knowledge: this.knowledge }),
        message: text,
      }))
    } catch (error) {
      logger.error({ error, chatId }, 'bot llm failed')
      await this.store.addMessage({ chatId, message: { role: 'bot', text: texts.failure } })
      await this.escalate({ chatId, who: context.displayName, messageId: null, reason: 'out_of_base', clientText: text, reply: texts.failure, detail: 'модель не ответила' })
      return { reply: texts.failure, leadId: null, escalation: 'out_of_base', replaced: false, limited: false, usage: null }
    }
    await this.store.recordUsage({ chatId, usage })

    const { draft, phoneInvalid, complete } = applyExtraction({ draft: context.draft, answer, knowledge: this.knowledge })

    // 1. Заявка готова → пишет код, подтверждение — шаблон, а не текст модели.
    if (complete) {
      const leadId = await this.writeLead({ chatId, draft, who: context.displayName, clientText: text })
      const order = computeOrder({ knowledge: this.knowledge, items: draftOrderItems({ draft }) })
      const reply = [
        texts.leadSaved({ name: draft.name!, phone: draft.phone!, items: order.itemsText }),
        `${order.summary}.`,
        ...order.notes.map((note) => `${note}.`),
      ].join('\n')
      await this.store.addMessage({ chatId, message: { role: 'bot', text: reply, usage } })
      await this.store.saveDraft({ chatId, draft: emptyDraft() })
      return { reply, leadId, escalation: null, replaced: false, limited: false, usage }
    }

    // 2. Кривой телефон → просим ещё раз шаблоном.
    let reply = phoneInvalid ? texts.badPhone : answer.reply.trim()
    let escalation: EscalationReason | null =
      answer.escalate !== 'none' ? answer.escalate : answer.mood === 'angry' ? 'angry' : null

    // 3. Проверка чисел: число не из базы → ответ модели не уходит.
    let replaced = false
    let replacedDetail: string | null = null
    if (!phoneInvalid) {
      const check = checkNumbers({
        reply,
        knowledge: this.knowledge,
        clientTexts: [...context.history.filter((m) => m.role === 'client').map((m) => m.text), text],
        quantities: draft.items.flatMap((item) => (item.quantity ? [item.quantity] : [])),
      })
      if (!check.ok) {
        replaced = true
        replacedDetail = `числа не из базы: ${check.unknown.join(', ')}`
        logger.warn({ chatId, unknown: check.unknown, reply }, 'bot reply replaced by number guard')
        reply = texts.askManager
        escalation = escalation === 'angry' ? 'angry' : 'out_of_base'
      }
    }

    // Вне базы: клиент должен услышать, что вопрос передан менеджеру.
    if (escalation === 'out_of_base' && !/менеджер/i.test(reply)) reply = `${reply}\n\n${texts.askManager}`

    const saved = await this.store.addMessage({
      chatId,
      message: { role: 'bot', text: reply, replaced, replacedDetail, originalText: replaced ? answer.reply : null, usage },
    })
    await this.store.saveDraft({ chatId, draft })

    if (escalation) {
      await this.escalate({ chatId, who: context.displayName, messageId: saved.id, reason: escalation, clientText: text, reply, detail: replacedDetail })
    }
    return { reply, leadId: null, escalation, replaced, limited: false, usage }
  }

  /**
   * /start — разговор с чистого листа: черновик заявки пуст, прошлые сообщения не идут в модель.
   * Переписка остаётся в БД; если до этого что-то было — в диалоге видна граница.
   */
  private async restart({ chatId }: { chatId: string }) {
    const before = await this.store.loadContext({ chatId, historyLimit: 1 })
    await this.store.resetContext({ chatId })
    await this.store.addMessage({ chatId, message: { role: 'client', text: '/start' } })
    if (before.history.length || before.draft.active) {
      await this.store.addMessage({ chatId, message: { role: 'event', text: 'разговор начат заново' } })
    }
    await this.store.addMessage({ chatId, message: { role: 'bot', text: texts.start } })
    return { reply: texts.start, leadId: null, escalation: null, replaced: false, limited: false, usage: null } satisfies HandleResult
  }

  private async templateReply({ chatId, clientText, reply }: { chatId: string; clientText: string; reply: string }) {
    await this.store.addMessage({ chatId, message: { role: 'client', text: clientText } })
    await this.store.addMessage({ chatId, message: { role: 'bot', text: reply } })
    return { reply, leadId: null, escalation: null, replaced: false, limited: false, usage: null } satisfies HandleResult
  }

  private async overLimit({ chatId }: { chatId: string }) {
    const today = await this.store.usageToday({ chatId })
    const over =
      today.clientMessages >= keys.limits.messagesPerDayPerChat ||
      today.chatUsd >= keys.limits.usdPerDayPerChat ||
      today.botUsd >= keys.limits.usdPerDayBot
    if (over) logger.warn({ chatId, ...today }, 'bot limit reached')
    return over
  }

  private async writeLead({ chatId, draft, who, clientText }: {
    chatId: string
    draft: LeadDraft
    who: string
    clientText: string
  }) {
    const order = computeOrder({ knowledge: this.knowledge, items: draftOrderItems({ draft }) })
    const note = order.notes.length ? order.notes.join('; ') : null
    const lead = await this.store.createLead({
      chatId,
      name: draft.name!,
      phone: draft.phone!,
      items: order.lines.map(({ product, quantity }) => ({ productId: product.id, name: product.name, quantity })),
      itemsText: order.itemsText,
      summary: order.summary,
      note,
    })
    await this.store.addMessage({ chatId, message: { role: 'event', text: 'заявка записана' } })
    await this.channel.post({
      kind: 'lead',
      chatId,
      who,
      quote: quote({ text: clientText }),
      details: [`${draft.name}, ${draft.phone}`, order.itemsText, order.summary, note].filter(Boolean).join('\n'),
    })
    return lead.id
  }

  private async escalate({ chatId, who, messageId, reason, clientText, reply, detail }: {
    chatId: string
    who: string
    messageId: string | null
    reason: EscalationReason
    clientText: string
    reply: string
    detail: string | null
  }) {
    await this.store.createManagerItem({ chatId, messageId, reason, quote: quote({ text: clientText }), botReply: reply, detail })
    await this.store.addMessage({
      chatId,
      message: { role: 'event', text: reason === 'angry' ? 'передано менеджеру: клиент недоволен' : 'передано менеджеру: вне базы' },
    })
    await this.channel.post({ kind: reason, chatId, who, quote: quote({ text: clientText }), details: `Ответ бота: ${reply}` })
  }
}
