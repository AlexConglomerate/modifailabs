import { leadRouter } from './leads/api/lead.controller'
import { managerRouter } from './manager/api/manager.controller'
import { dialogRouter } from './dialogs/api/dialog.controller'
import { evalRouter } from './evals/api/eval.controller'

export const router = {
  ...leadRouter,
  ...managerRouter,
  ...dialogRouter,
  ...evalRouter,
}

export type AppRouter = typeof router
