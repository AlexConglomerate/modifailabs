import { api } from '../../api'
import { shopKnowledgeSchema } from '../shopKnowledge'

// База знаний для страницы «Товары»: тот же файл, из которого собираются промпт и проверка чисел.
export const knowledgeRouter = {
  shopKnowledge: api
    .output(shopKnowledgeSchema)
    .handler(({ context }) => context.injector.resolve('knowledge')),
}
