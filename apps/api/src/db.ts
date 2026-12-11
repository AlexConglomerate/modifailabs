import { MikroORM } from '@mikro-orm/postgresql'
import { ormConfig } from '../mikro-orm.config'
import { logger } from './logger'

// ORM + миграции при старте (как src/migrate.ts в Bany): данные переживают деплои.
export const initOrm = async ({ clientUrl }: { clientUrl?: string } = {}) => {
  const orm = await MikroORM.init(ormConfig({ clientUrl }))
  const pending = await orm.migrator.getPending()
  if (pending.length) {
    logger.info({ migrations: pending.map((m) => m.name) }, 'applying migrations')
    await orm.migrator.up()
  }
  return orm
}
