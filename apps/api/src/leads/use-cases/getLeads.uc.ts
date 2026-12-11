import { createInject } from '../../createInject'
import type { LeadRepoQuery } from '../wrapper/lead.repo.query'
import type { leadDto } from '../_validation/fields'

type Output = typeof leadDto.leadList._output

export class GetLeadsUseCase {
  static inject = createInject(['LeadRepoQuery'])
  constructor(private leads: LeadRepoQuery) {}

  async execute(): Promise<Output> {
    const rows = await this.leads.list({ limit: 500 })
    return rows.map(({ id, chatId, name, phone, itemsText, summary, note, createdAt }) =>
      ({ id, chatId, name, phone, itemsText, summary, note: note ?? null, createdAt }))
  }
}
