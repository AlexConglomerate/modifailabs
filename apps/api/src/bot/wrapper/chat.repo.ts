import type { EntityManager } from '@mikro-orm/postgresql'
import { createInject } from '../../createInject'
import { Chat } from '../_dbEntity/chat.entity'

export class ChatRepository {
  static inject = createInject(['em'])
  constructor(private em: EntityManager) {}

  /** Чат по id Telegram: создаём при первом сообщении, имя и @username обновляем. */
  async upsertTelegramChat({ telegramId, username, firstName }: { telegramId: string; username: string | null; firstName: string | null }) {
    let chat = await this.em.findOne(Chat, { telegramId })
    if (!chat) chat = this.em.create(Chat, { telegramId, username, firstName, draft: null })
    else {
      chat.username = username
      chat.firstName = firstName
    }
    await this.em.flush()
    return chat
  }
}
