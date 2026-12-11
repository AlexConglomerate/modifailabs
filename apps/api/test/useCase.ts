import { createInjector } from 'typed-inject'
import { keys } from '@app/keys'
import { HandleClientMessageUseCase } from '../src/bot/use-cases/handleClientMessage.uc'
import { SandboxBotStore, SandboxChannel } from '../src/bot/wrapper/sandboxBot'
import type { BotLlm, UsageToday } from '../src/bot/ports'
import { loadShopKnowledge } from '../src/knowledge/shopKnowledge'

/** Use case бота в песочнице с моделью-заглушкой. */
export const sandboxUseCase = ({ llm, today }: { llm: BotLlm; today?: UsageToday }) => {
  const store = new SandboxBotStore(today)
  const useCase = createInjector()
    .provideValue('botStore', store)
    .provideValue('channelNotifier', new SandboxChannel(store.events))
    .provideValue('botLlm', llm)
    .provideValue('knowledge', loadShopKnowledge())
    .provideValue('botModel', keys.ai.models.bot as string)
    .injectClass(HandleClientMessageUseCase)
  const say = (text: string) => useCase.execute({ chatId: 'test', input: { kind: 'text', text } })
  return { store, useCase, say }
}
