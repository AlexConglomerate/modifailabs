import type { EntityManager } from '@mikro-orm/postgresql'
import { createInject } from '../../createInject'
import { Lead } from '../_dbEntity/lead.entity'

export class LeadRepoQuery {
  static inject = createInject(['em'])
  constructor(private em: EntityManager) {}

  list({ limit }: { limit: number }) {
    return this.em.find(Lead, {}, { orderBy: { createdAt: 'desc' }, limit })
  }
}
