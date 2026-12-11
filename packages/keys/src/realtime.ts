// Контракт WebSocket-соединения (как packages/shared/src/ws/realtime.ts в Bany).
// Всё, что летает по сокету, описано здесь один раз: api отправляет по этим схемам,
// web принимает и типизирует. Отличие от Bany: входа нет, хаб рассылает всем
// открытым вкладкам (broadcast), поэтому событий от клиента нет вовсе.
import { z } from 'zod'

export const WS_PATH = '/ws'

export const serverEvents = {
  'connection:ready': z.object({ connectionId: z.string() }),
  'lead:new': z.object({ leadId: z.string(), chatId: z.string() }),
  'manager:new': z.object({ itemId: z.string(), chatId: z.string() }),
  'dialog:message': z.object({ chatId: z.string() }),
  'eval:case': z.object({ runId: z.string(), caseId: z.string(), passed: z.boolean() }),
  'eval:done': z.object({ runId: z.string() }),
} satisfies Record<string, z.ZodTypeAny>

type EventUnion<M extends Record<string, z.ZodTypeAny>> = {
  [K in keyof M]: { type: K; payload: z.infer<M[K]> }
}[keyof M]

export type ServerEvent = EventUnion<typeof serverEvents>
export type ServerEventName = keyof typeof serverEvents
export type ServerEventOf<K extends ServerEventName> = Extract<ServerEvent, { type: K }>

const serverMessageSchema = z.discriminatedUnion(
  'type',
  Object.entries(serverEvents).map(([type, payload]) =>
    z.object({ type: z.literal(type), payload }),
  ) as never,
)

/** Парс + валидация входящего события. Кидает ZodError на мусоре. */
export const parseServerEvent = (raw: unknown): ServerEvent =>
  serverMessageSchema.parse(raw) as ServerEvent

/** Типобезопасный конструктор конверта: имя и форма payload проверяются TS. */
export const serverEvent = <K extends ServerEventName>({ type, payload }: {
  type: K
  payload: z.infer<(typeof serverEvents)[K]>
}): ServerEventOf<K> => ({ type, payload }) as ServerEventOf<K>
