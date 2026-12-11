import { ORPCError } from '@orpc/server'
import { createInject } from '../../createInject'
import { chatTitle } from '../chatTitle'
import type { DialogRepoQuery } from '../wrapper/dialog.repo.query'
import type { dialogDto } from '../_validation/fields'

type Summary = (typeof dialogDto.dialogList._output)[number]
type Loaded = Awaited<ReturnType<DialogRepoQuery['chats']>>

const summarize = ({ loaded }: { loaded: Loaded }): Summary[] =>
  loaded.chats.map((chat) => {
    const messages = loaded.messages.filter((message) => message.chatId === chat.id)
    const items = loaded.items.filter((item) => item.chatId === chat.id)
    const last = [...messages].reverse().find((message) => message.role !== 'event')
    return {
      id: chat.id,
      who: chatTitle({ chat }),
      lastMessageAt: chat.lastMessageAt,
      lastText: last?.text ?? '',
      messageCount: messages.filter((message) => message.role !== 'event').length,
      costUsd: messages.reduce((acc, message) => acc + message.costUsd, 0),
      hasLead: loaded.leads.some((lead) => lead.chatId === chat.id),
      hasOutOfBase: items.some((item) => item.reason === 'out_of_base'),
      hasAngry: items.some((item) => item.reason === 'angry'),
    }
  })

export class GetDialogsUseCase {
  static inject = createInject(['DialogRepoQuery'])
  constructor(private repo: DialogRepoQuery) {}

  async execute(): Promise<typeof dialogDto.dialogList._output> {
    return summarize({ loaded: await this.repo.chats({ limit: 200 }) })
  }
}

export class GetDialogUseCase {
  static inject = createInject(['DialogRepoQuery'])
  constructor(private repo: DialogRepoQuery) {}

  async execute({ id }: typeof dialogDto.dialogGetInput._output): Promise<typeof dialogDto.dialogGet._output> {
    const loaded = await this.repo.chats({ ids: [id], limit: 1 })
    const [dialog] = summarize({ loaded })
    if (!dialog) throw new ORPCError('NOT_FOUND', { message: 'Диалог не найден' })
    return {
      dialog,
      messages: loaded.messages.map((message) => ({
        id: message.id,
        role: message.role as 'client' | 'bot' | 'event',
        text: message.text,
        replaced: message.replaced,
        replacedDetail: message.replacedDetail ?? null,
        originalText: message.originalText ?? null,
        costUsd: message.costUsd,
        createdAt: message.createdAt,
      })),
    }
  }
}
