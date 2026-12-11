import { createInject } from '../../createInject'
import { chatTitle } from '../../dialogs/chatTitle'
import type { ManagerItemRepoQuery } from '../wrapper/managerItem.repo.query'
import type { managerDto } from '../_validation/fields'

type Output = typeof managerDto.managerList._output

export class GetManagerItemsUseCase {
  static inject = createInject(['ManagerItemRepoQuery'])
  constructor(private repo: ManagerItemRepoQuery) {}

  async execute(): Promise<Output> {
    const { items, chats } = await this.repo.list({ limit: 300 })
    return items.map((item) => ({
      id: item.id,
      chatId: item.chatId,
      who: chatTitle({ chat: chats.get(item.chatId) ?? null }),
      reason: item.reason as 'out_of_base' | 'angry',
      quote: item.quote,
      botReply: item.botReply,
      detail: item.detail ?? null,
      createdAt: item.createdAt,
    }))
  }
}
