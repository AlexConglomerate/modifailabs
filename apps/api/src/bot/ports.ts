// Порты ядра бота. HandleClientMessage знает только эти интерфейсы, поэтому один и тот же
// use case обслуживает и Telegram (БД + канал + OpenAI), и прогон проверок (песочница в
// памяти + любая модель, включая claude CLI).
import type { AiUsageMetrics } from '../aiUsage/pricing'
import type { BotAnswer, EscalationReason, LeadDraft } from './_validation/fields'
import type { LeadItem } from '../leads/_dbEntity/lead.entity'

// ── LLM ──────────────────────────────────────────────────────────────────────────
export interface LlmMessage {
  role: 'client' | 'bot'
  text: string
}

export interface BotLlm {
  answer(args: {
    model: string
    system: string
    history: LlmMessage[]
    /** Служебная справка для модели: черновик заявки. */
    state: string
    message: string
  }): Promise<{ answer: BotAnswer; usage: AiUsageMetrics }>
}

// ── Хранилище ────────────────────────────────────────────────────────────────────
export interface ChatContext {
  displayName: string
  username: string | null
  draft: LeadDraft
  history: LlmMessage[]
}

export interface SavedMessage {
  role: 'client' | 'bot' | 'event'
  text: string
  replaced?: boolean
  replacedDetail?: string | null
  originalText?: string | null
  usage?: AiUsageMetrics | null
}

export interface UsageToday {
  clientMessages: number
  chatUsd: number
  botUsd: number
}

export interface BotStore {
  loadContext(args: { chatId: string; historyLimit: number }): Promise<ChatContext>
  saveDraft(args: { chatId: string; draft: LeadDraft }): Promise<void>
  /** Начать разговор заново: черновик пуст, в историю для модели идут только новые сообщения. */
  resetContext(args: { chatId: string }): Promise<void>
  addMessage(args: { chatId: string; message: SavedMessage }): Promise<{ id: string }>
  createLead(args: {
    chatId: string
    name: string
    phone: string
    items: LeadItem[]
    itemsText: string
    summary: string
    note: string | null
  }): Promise<{ id: string }>
  createManagerItem(args: {
    chatId: string
    messageId: string | null
    reason: EscalationReason
    quote: string
    botReply: string
    detail: string | null
  }): Promise<{ id: string }>
  recordUsage(args: { chatId: string; usage: AiUsageMetrics }): Promise<void>
  usageToday(args: { chatId: string }): Promise<UsageToday>
}

// ── Канал менеджера ──────────────────────────────────────────────────────────────
export type ChannelPostKind = 'lead' | EscalationReason

export interface ChannelNotifier {
  /** «Сообщи и забудь»: не бросает, ошибка отправки пишется в лог и не ломает ответ клиенту. */
  post(args: { kind: ChannelPostKind; chatId: string; who: string; quote: string; details: string }): Promise<void>
}
