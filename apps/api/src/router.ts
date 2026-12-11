import { leadRouter } from './leads/api/lead.controller'
import { managerRouter } from './manager/api/manager.controller'
import { dialogRouter } from './dialogs/api/dialog.controller'
import { evalRouter } from './evals/api/eval.controller'
import { knowledgeRouter } from './knowledge/api/knowledge.controller'

export const router = {
  ...leadRouter,
  ...managerRouter,
  ...dialogRouter,
  ...evalRouter,
  ...knowledgeRouter,
}

export type AppRouter = typeof router
