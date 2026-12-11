import type { IChat } from '../bot/_dbEntity/chat.entity'

/** Как показывать клиента: имя и @username, если есть. */
export const chatTitle = ({ chat }: { chat: Pick<IChat, 'firstName' | 'username'> | null }) =>
  chat ? [chat.firstName, chat.username ? `@${chat.username}` : null].filter(Boolean).join(' ') || 'Клиент' : 'Клиент'
