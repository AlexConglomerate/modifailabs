import type { EntityManager } from '@mikro-orm/postgresql'
import { serverEvent } from '@app/keys'
import { createInject } from '../../createInject'
import { startOfTodayBishkek } from '../../periods'
import type { Realtime } from '../../realtime/realtimeHub'
import { AiUsage } from '../../aiUsage/_dbEntity/aiUsage.entity'
import { Lead } from '../../leads/_dbEntity/lead.entity'
import { ManagerItem } from '../../manager/_dbEntity/managerItem.entity'
import { Chat } from '../_dbEntity/chat.entity'
import { Message } from '../_dbEntity/message.entity'
import { emptyDraft } from '../_validation/fields'
import type { BotStore } from '../ports'

// Хранилище бота в Postgres для настоящих чатов (Telegram). После каждой записи — событие
// в realtime, чтобы сайт (заявки, менеджеру, диалоги) обновлялся без перезагрузки.
export class DbBotStore implements BotStore {
  static inject = createInject(['em', 'realtime'])

  constructor(private em: EntityManager, private realtime: Realtime) {}

  async loadContext({ chatId, historyLimit }: Parameters<BotStore['loadContext']>[0]) {
    const chat = await this.em.findOneOrFail(Chat, { id: chatId })
    const recent = await this.em.find(
      Message,
      {
        chatId,
        role: { $in: ['client', 'bot'] },
        ...(chat.contextResetAt ? { createdAt: { $gte: chat.contextResetAt } } : {}),
      },
      { orderBy: { createdAt: 'desc' }, limit: historyLimit },
    )
    return {
      displayName: [chat.firstName, chat.username ? `@${chat.username}` : null].filter(Boolean).join(' ') || 'Клиент',
      username: chat.username ?? null,
      draft: chat.draft ?? emptyDraft(),
      history: recent.reverse().map((message) => ({ role: message.role as 'client' | 'bot', text: message.text })),
    }
  }

  async saveDraft({ chatId, draft }: Parameters<BotStore['saveDraft']>[0]) {
    const chat = await this.em.findOneOrFail(Chat, { id: chatId })
    chat.draft = draft
    await this.em.flush()
  }

  async resetContext({ chatId }: Parameters<BotStore['resetContext']>[0]) {
    const chat = await this.em.findOneOrFail(Chat, { id: chatId })
    chat.draft = emptyDraft()
    chat.contextResetAt = new Date()
    await this.em.flush()
  }

  async addMessage({ chatId, message }: Parameters<BotStore['addMessage']>[0]) {
    const saved = this.em.create(Message, {
      chatId,
      role: message.role,
      text: message.text,
      replaced: message.replaced ?? false,
      replacedDetail: message.replacedDetail ?? null,
      originalText: message.originalText ?? null,
      model: message.usage?.model ?? null,
      inputTokens: message.usage?.inputTokens ?? 0,
      outputTokens: message.usage?.outputTokens ?? 0,
      costUsd: message.usage?.costUsd ?? 0,
    })
    const chat = await this.em.findOneOrFail(Chat, { id: chatId })
    chat.lastMessageAt = new Date()
    await this.em.flush()
    this.realtime.broadcast({ event: serverEvent({ type: 'dialog:message', payload: { chatId } }) })
    return { id: saved.id }
  }

  async createLead(args: Parameters<BotStore['createLead']>[0]) {
    const lead = this.em.create(Lead, args)
    await this.em.flush()
    this.realtime.broadcast({ event: serverEvent({ type: 'lead:new', payload: { leadId: lead.id, chatId: args.chatId } }) })
    return { id: lead.id }
  }

  async createManagerItem(args: Parameters<BotStore['createManagerItem']>[0]) {
    const item = this.em.create(ManagerItem, args)
    await this.em.flush()
    this.realtime.broadcast({ event: serverEvent({ type: 'manager:new', payload: { itemId: item.id, chatId: args.chatId } }) })
    return { id: item.id }
  }

  async recordUsage({ chatId, usage }: Parameters<BotStore['recordUsage']>[0]) {
    this.em.create(AiUsage, {
      scenario: 'bot',
      chatId,
      runId: null,
      evalSource: null,
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costUsd: usage.costUsd,
    })
    await this.em.flush()
  }

  async usageToday({ chatId }: { chatId: string }) {
    const since = startOfTodayBishkek()
    const clientMessages = await this.em.count(Message, { chatId, role: 'client', createdAt: { $gte: since } })
    const usages = await this.em.find(AiUsage, { scenario: 'bot', createdAt: { $gte: since } }, { fields: ['chatId', 'costUsd'] })
    const chatUsd = usages.filter((usage) => usage.chatId === chatId).reduce((acc, usage) => acc + usage.costUsd, 0)
    const botUsd = usages.reduce((acc, usage) => acc + usage.costUsd, 0)
    return { clientMessages, chatUsd, botUsd }
  }
}
