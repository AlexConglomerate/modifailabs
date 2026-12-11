import { createInjector } from 'typed-inject'
import type { EntityManager, MikroORM } from '@mikro-orm/postgresql'
import { keys } from '@app/keys'
import { shopKnowledge } from './knowledge/shopKnowledge'
import { realtimeHub, type Realtime } from './realtime/realtimeHub'
import type { BotLlm, ChannelNotifier } from './bot/ports'
import { DbBotStore } from './bot/wrapper/dbBotStore'
import { OpenAiBotLlm } from './bot/wrapper/openAiBotLlm'
import { HandleClientMessageUseCase } from './bot/use-cases/handleClientMessage.uc'
import { ChatRepository } from './bot/wrapper/chat.repo'
import { telegramRuntime } from './telegram/telegramRuntime'
import { LeadRepoQuery } from './leads/wrapper/lead.repo.query'
import { GetLeadsUseCase } from './leads/use-cases/getLeads.uc'
import { ManagerItemRepoQuery } from './manager/wrapper/managerItem.repo.query'
import { GetManagerItemsUseCase } from './manager/use-cases/getManagerItems.uc'
import { DialogRepoQuery } from './dialogs/wrapper/dialog.repo.query'
import { GetDialogsUseCase, GetDialogUseCase } from './dialogs/use-cases/dialogs.uc'
import { EvalRunRepoQuery } from './evals/wrapper/evalRun.repo.query'
import {
  EvalBudget,
  GetEvalOverviewUseCase,
  GetEvalRunUseCase,
  StartEvalRunUseCase,
} from './evals/use-cases/siteEvals.uc'

export type ServiceKey =
  | 'em'
  | 'orm'
  | 'realtime'
  | 'knowledge'
  | 'botModel'
  | 'botStore'
  | 'channelNotifier'
  | 'botLlm'
  | 'evalLlm'
  | 'ChatRepository'
  | 'HandleClientMessageUseCase'
  | 'LeadRepoQuery'
  | 'GetLeadsUseCase'
  | 'ManagerItemRepoQuery'
  | 'GetManagerItemsUseCase'
  | 'DialogRepoQuery'
  | 'GetDialogsUseCase'
  | 'GetDialogUseCase'
  | 'EvalRunRepoQuery'
  | 'EvalBudget'
  | 'GetEvalOverviewUseCase'
  | 'GetEvalRunUseCase'
  | 'StartEvalRunUseCase'

/** Подмены для тестов: модель-заглушка, канал в памяти. */
export interface InjectorOverrides {
  botLlm?: BotLlm
  evalLlm?: BotLlm
  channelNotifier?: ChannelNotifier
  realtime?: Realtime
}

const openAiBotLlm = new OpenAiBotLlm()

// Per-request DI (как container.ts в Bany): em — форк на запрос / на апдейт Telegram.
export function createAppInjector({ em, orm, overrides = {} }: { em: EntityManager; orm: MikroORM; overrides?: InjectorOverrides }) {
  return createInjector()
    .provideValue('em', em)
    .provideValue('orm', orm)
    .provideValue('realtime', overrides.realtime ?? realtimeHub)
    .provideValue('knowledge', shopKnowledge())
    .provideValue('botModel', keys.ai.models.bot as string)
    .provideValue('botLlm', overrides.botLlm ?? (openAiBotLlm as BotLlm))
    .provideValue('evalLlm', overrides.evalLlm ?? (openAiBotLlm as BotLlm))
    .provideValue('channelNotifier', overrides.channelNotifier ?? telegramRuntime.channel())

    .provideClass('botStore', DbBotStore)
    .provideClass('ChatRepository', ChatRepository)
    .provideClass('HandleClientMessageUseCase', HandleClientMessageUseCase)

    .provideClass('LeadRepoQuery', LeadRepoQuery)
    .provideClass('GetLeadsUseCase', GetLeadsUseCase)
    .provideClass('ManagerItemRepoQuery', ManagerItemRepoQuery)
    .provideClass('GetManagerItemsUseCase', GetManagerItemsUseCase)
    .provideClass('DialogRepoQuery', DialogRepoQuery)
    .provideClass('GetDialogsUseCase', GetDialogsUseCase)
    .provideClass('GetDialogUseCase', GetDialogUseCase)

    .provideClass('EvalRunRepoQuery', EvalRunRepoQuery)
    .provideClass('EvalBudget', EvalBudget)
    .provideClass('GetEvalOverviewUseCase', GetEvalOverviewUseCase)
    .provideClass('GetEvalRunUseCase', GetEvalRunUseCase)
    .provideClass('StartEvalRunUseCase', StartEvalRunUseCase)
}

export type AppInjector = ReturnType<typeof createAppInjector>
