import type { EntityManager } from '@mikro-orm/postgresql'
import { createInject } from '../../createInject'
import { Chat } from '../../bot/_dbEntity/chat.entity'
import { ManagerItem } from '../_dbEntity/managerItem.entity'

export class ManagerItemRepoQuery {
  static inject = createInject(['em'])
  constructor(private em: EntityManager) {}

  async list({ limit }: { limit: number }) {
    const items = await this.em.find(ManagerItem, {}, { orderBy: { createdAt: 'desc' }, limit })
    const chats = await this.em.find(Chat, { id: { $in: [...new Set(items.map((item) => item.chatId))] } })
    return { items, chats: new Map(chats.map((chat) => [chat.id, chat])) }
  }
}
