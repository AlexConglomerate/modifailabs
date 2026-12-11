import type { SandboxEvents, TranscriptTurn } from '../../evals/_dbEntity/evalResult.entity'
import type { AiUsageMetrics } from '../../aiUsage/pricing'
import { emptyDraft, type LeadDraft } from '../_validation/fields'
import type { BotStore, ChannelNotifier, UsageToday } from '../ports'

// Песочница для прогона проверок и тестов: тот же use case, но заявки, очередь менеджера
// и посты канала остаются в памяти прогона и попадают в результат кейса.
export class SandboxBotStore implements BotStore {
  draft: LeadDraft = emptyDraft()
  transcript: TranscriptTurn[] = []
  events: SandboxEvents = { leads: [], managerItems: [], channelPosts: [] }
  usages: AiUsageMetrics[] = []
  private counter = 0
  /** С какого элемента transcript начинается история для модели (после /start). */
  private resetAt = 0

  constructor(private today: UsageToday = { clientMessages: 0, chatUsd: 0, botUsd: 0 }) {}

  async loadContext({ historyLimit }: { chatId: string; historyLimit: number }) {
    const history = this.transcript
      .slice(this.resetAt)
      .filter((turn) => turn.role !== 'event')
      .slice(-historyLimit)
      .map((turn) => ({ role: turn.role as 'client' | 'bot', text: turn.text }))
    return { displayName: 'Тестовый клиент', username: null, draft: this.draft, history }
  }

  async saveDraft({ draft }: { chatId: string; draft: LeadDraft }) {
    this.draft = draft
  }

  async resetContext() {
    this.draft = emptyDraft()
    this.resetAt = this.transcript.length
  }

  async addMessage({ message }: Parameters<BotStore['addMessage']>[0]) {
    this.transcript.push({ role: message.role, text: message.text, ...(message.replaced ? { replaced: true } : {}) })
    return { id: `m${++this.counter}` }
  }

  async createLead(args: Parameters<BotStore['createLead']>[0]) {
    this.events.leads.push({ items: args.items, itemsText: args.itemsText, name: args.name, phone: args.phone, note: args.note, summary: args.summary })
    return { id: `lead${++this.counter}` }
  }

  async createManagerItem(args: Parameters<BotStore['createManagerItem']>[0]) {
    this.events.managerItems.push({ reason: args.reason, quote: args.quote })
    return { id: `mi${++this.counter}` }
  }

  async recordUsage({ usage }: { chatId: string; usage: AiUsageMetrics }) {
    this.usages.push(usage)
  }

  async usageToday() {
    return this.today
  }
}

export class SandboxChannel implements ChannelNotifier {
  constructor(private events: SandboxEvents) {}

  async post({ kind, who, quote, details }: Parameters<ChannelNotifier['post']>[0]) {
    this.events.channelPosts.push({ kind, text: `${who}: «${quote}»\n${details}` })
  }
}
