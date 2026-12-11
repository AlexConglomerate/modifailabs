import type { EntityManager } from '@mikro-orm/postgresql'
import { createInject } from '../../createInject'
import { Chat } from '../../bot/_dbEntity/chat.entity'
import { Message } from '../../bot/_dbEntity/message.entity'
import { Lead } from '../../leads/_dbEntity/lead.entity'
import { ManagerItem } from '../../manager/_dbEntity/managerItem.entity'

export class DialogRepoQuery {
  static inject = createInject(['em'])
  constructor(private em: EntityManager) {}

  async chats({ ids, limit }: { ids?: string[]; limit: number }) {
    const chats = await this.em.find(Chat, ids ? { id: { $in: ids } } : {}, { orderBy: { lastMessageAt: 'desc' }, limit })
    const chatIds = chats.map((chat) => chat.id)
    const [messages, leads, items] = await Promise.all([
      this.em.find(Message, { chatId: { $in: chatIds } }, { orderBy: { createdAt: 'asc' } }),
      this.em.find(Lead, { chatId: { $in: chatIds } }, { fields: ['chatId'] }),
      this.em.find(ManagerItem, { chatId: { $in: chatIds } }, { fields: ['chatId', 'reason'] }),
    ])
    return { chats, messages, leads, items }
  }
}
