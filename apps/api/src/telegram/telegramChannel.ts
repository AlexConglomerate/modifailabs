import type { Api } from 'grammy'
import { keys } from '@app/keys'
import { logger } from '../logger'
import type { ChannelNotifier, ChannelPostKind } from '../bot/ports'

const titles: Record<ChannelPostKind, string> = {
  lead: '✓ Новая заявка',
  out_of_base: '! Вне базы',
  angry: '× Клиент недоволен',
}

const time = () =>
  new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Bishkek', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Пост в публичный канал менеджера. Бот — админ канала. Ошибка отправки пишется в лог и
// не ломает ответ клиенту.
export class TelegramChannel implements ChannelNotifier {
  constructor(private api: Api, private siteUrl: string) {}

  async post({ kind, chatId, who, quote, details }: Parameters<ChannelNotifier['post']>[0]) {
    const target = keys.telegram.channelChatId
    if (!target) {
      logger.warn({ kind, chatId }, 'channel post skipped: keys.telegram.channelUsername is empty')
      return
    }
    const text = [
      titles[kind],
      `${who} · ${time()}`,
      `«${quote}»`,
      details,
      `${this.siteUrl}${keys.pages.dialogs}/${chatId}`,
    ].join('\n\n')
    try {
      await this.api.sendMessage(target, text, { link_preview_options: { is_disabled: true } })
    } catch (error) {
      logger.error({ error, kind, chatId }, 'channel post failed')
    }
  }
}

/** Канал выключен (локально без тестового бота): пост только в лог. */
export const logOnlyChannel: ChannelNotifier = {
  async post({ kind, chatId, quote }) {
    logger.info({ kind, chatId, quote }, 'channel post (bot disabled locally)')
  },
}
