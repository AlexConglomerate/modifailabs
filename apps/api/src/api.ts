import { os } from '@orpc/server'
import type { MikroORM } from '@mikro-orm/postgresql'
import { createAppInjector, type AppInjector, type InjectorOverrides } from './container'
import { logger } from './logger'

export interface BaseContext {
  orm: MikroORM
  overrides?: InjectorOverrides
}

export interface AppContext extends BaseContext {
  injector: AppInjector
}

// Сайт без входа: один публичный `api`. Каждому запросу — свой форк EntityManager и injector.
export const api = os
  .$context<BaseContext>()
  .use(async ({ path, next }) => {
    try {
      return await next({})
    } catch (error) {
      logger.error({ procedure: path.join('.'), error }, 'handler error')
      throw error
    }
  })
  .use(async ({ context, next }) => {
    const injector = createAppInjector({ em: context.orm.em.fork(), orm: context.orm, overrides: context.overrides })
    return next({ context: { injector } })
  })
