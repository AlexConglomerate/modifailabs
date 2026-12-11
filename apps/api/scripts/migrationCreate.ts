// Сгенерировать миграцию из разницы сущностей и БД: pnpm --filter api migration:create
import { MikroORM } from '@mikro-orm/postgresql'
import { ormConfig } from '../mikro-orm.config'

const orm = await MikroORM.init(ormConfig())
try {
  const result = await orm.migrator.create()
  console.log(result.fileName ? `created ${result.fileName}` : 'no changes')
} finally {
  await orm.close(true)
}
