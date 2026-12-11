import { z } from 'zod'

export const dialogSummaryFields = z.object({
  id: z.string(),
  who: z.string(),
  lastMessageAt: z.date(),
  lastText: z.string(),
  messageCount: z.number(),
  costUsd: z.number(),
  hasLead: z.boolean(),
  hasOutOfBase: z.boolean(),
  hasAngry: z.boolean(),
})

export const dialogMessageFields = z.object({
  id: z.string(),
  role: z.enum(['client', 'bot', 'event']),
  text: z.string(),
  replaced: z.boolean(),
  replacedDetail: z.string().nullable(),
  originalText: z.string().nullable(),
  costUsd: z.number(),
  createdAt: z.date(),
})

export const dialogDto = {
  dialogList: z.array(dialogSummaryFields),
  dialogGetInput: z.object({ id: z.string().uuid() }),
  dialogGet: z.object({
    dialog: dialogSummaryFields,
    messages: z.array(dialogMessageFields),
  }),
}
