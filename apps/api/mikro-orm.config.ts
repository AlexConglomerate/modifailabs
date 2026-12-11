import { defineConfig, EntityCaseNamingStrategy } from '@mikro-orm/postgresql'
import { Migrator } from '@mikro-orm/migrations'
import { env } from './src/env'
import { Chat } from './src/bot/_dbEntity/chat.entity'
import { Message } from './src/bot/_dbEntity/message.entity'
import { Lead } from './src/leads/_dbEntity/lead.entity'
import { ManagerItem } from './src/manager/_dbEntity/managerItem.entity'
import { EvalRun } from './src/evals/_dbEntity/evalRun.entity'
import { EvalResult } from './src/evals/_dbEntity/evalResult.entity'
import { AiUsage } from './src/aiUsage/_dbEntity/aiUsage.entity'

export const microEntities = [Chat, Message, Lead, ManagerItem, EvalRun, EvalResult, AiUsage]

export const ormConfig = ({ clientUrl = env.DATABASE_URL }: { clientUrl?: string } = {}) =>
  defineConfig({
    clientUrl,
    entities: microEntities,
    extensions: [Migrator],
    migrations: { path: `${import.meta.dirname}/migrations`, pathTs: `${import.meta.dirname}/migrations`, emit: 'ts' },
    namingStrategy: EntityCaseNamingStrategy,
    // Render Postgres требует TLS снаружи; внутренний адрес Render и локальный docker — без него.
    driverOptions: clientUrl.includes('render.com') ? { ssl: { rejectUnauthorized: false } } : {},
    debug: false,
  })

export default ormConfig()
