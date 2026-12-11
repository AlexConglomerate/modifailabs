// Очистить переписку и всё, что из неё выросло: pnpm db:clean [--yes]
// Удаляет чаты, сообщения, заявки, карточки менеджеру и расходы бота в чатах (вместе с ними
// обнуляются дневные лимиты). Прогоны проверок и их расходы остаются.
// Без --yes только показывает базу и сколько строк будет удалено.
// База — DATABASE_URL; другую можно передать так: DATABASE_URL=postgres://… pnpm db:clean
import { type EntityName, type FilterQuery, MikroORM } from '@mikro-orm/postgresql'
import { ormConfig } from '../mikro-orm.config'
import { AiUsage } from '../src/aiUsage/_dbEntity/aiUsage.entity'
import { Chat } from '../src/bot/_dbEntity/chat.entity'
import { Message } from '../src/bot/_dbEntity/message.entity'
import { env } from '../src/env'
import { EvalRun } from '../src/evals/_dbEntity/evalRun.entity'
import { Lead } from '../src/leads/_dbEntity/lead.entity'
import { ManagerItem } from '../src/manager/_dbEntity/managerItem.entity'

const confirmed = process.argv.includes('--yes')
const { host, pathname } = new URL(env.DATABASE_URL)

const orm = await MikroORM.init(ormConfig())
try {
  console.log(`\nБаза: ${host}${pathname}\n`)
  await orm.em.fork().transactional(async (em) => {
    const clean = async <T extends object>({ title, entity, where = {} }: { title: string; entity: EntityName<T>; where?: FilterQuery<NoInfer<T>> }) => {
      const count = confirmed ? await em.nativeDelete(entity, where) : await em.count(entity, where)
      console.log(`  ${title}: ${count}`)
    }
    await clean({ title: 'сообщения', entity: Message })
    await clean({ title: 'заявки', entity: Lead })
    await clean({ title: 'карточки менеджеру', entity: ManagerItem })
    await clean({ title: 'расходы бота в чатах', entity: AiUsage, where: { scenario: 'bot' } })
    await clean({ title: 'чаты', entity: Chat })
    console.log(`\nПрогоны проверок остаются: ${await em.count(EvalRun)}`)
  })
  console.log(confirmed ? 'Удалено. Обновите страницу сайта.\n' : 'Ничего не удалено. Чтобы удалить: pnpm db:clean --yes\n')
} finally {
  await orm.close()
}
