import type { ChannelNotifier } from '../bot/ports'
import { logOnlyChannel } from './telegramChannel'

// Какой канал менеджера сейчас активен: настоящий (бот запущен) или «только лог».
// Выставляется на старте в server.ts, читается контейнером.
let channel: ChannelNotifier = logOnlyChannel

export const telegramRuntime = {
  channel: () => channel,
  setChannel: ({ notifier }: { notifier: ChannelNotifier }) => {
    channel = notifier
  },
}
