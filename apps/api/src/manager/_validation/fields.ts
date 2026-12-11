import { z } from 'zod'

export const managerItemFields = z.object({
  id: z.string(),
  chatId: z.string(),
  who: z.string(),
  reason: z.enum(['out_of_base', 'angry']),
  quote: z.string(),
  botReply: z.string(),
  detail: z.string().nullable(),
  createdAt: z.date(),
})

export const managerDto = {
  managerList: z.array(managerItemFields),
}
