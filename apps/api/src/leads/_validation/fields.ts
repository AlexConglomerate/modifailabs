import { z } from 'zod'

export const leadFields = z.object({
  id: z.string(),
  chatId: z.string(),
  name: z.string(),
  phone: z.string(),
  itemsText: z.string(),
  summary: z.string(),
  note: z.string().nullable(),
  createdAt: z.date(),
})

export const leadDto = {
  leadItem: leadFields,
  leadList: z.array(leadFields),
}
