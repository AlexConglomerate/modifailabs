import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { formatKgs } from '@app/keys'
import { orpc } from '../orpc'
import { Card, Chat, PageTitle, Pill, formatWhen, pillStyle } from '../ui'

export function DialogsPage() {
  const { id } = useParams({ strict: false }) as { id?: string }
  const { data: dialogs = [] } = useQuery(orpc.dialogList.queryOptions())

  return (
    <>
      <PageTitle
        title="Диалоги"
        text="Все переписки клиентов с ботом. Видно, где бот записал заявку или позвал менеджера, и сколько стоил разговор."
      />
      <div className="flex flex-wrap items-start gap-4">
        <nav className={`${id ? 'hidden md:block' : ''} w-full flex-[1_1_300px] overflow-hidden rounded-xl border border-slate-200 bg-white md:w-auto md:max-w-[360px]`}>
          {dialogs.length === 0 && <div className="p-4 text-slate-600">Диалогов пока нет.</div>}
          {dialogs.map((d) => (
            <Link
              key={d.id}
              to="/dialogs/$id"
              params={{ id: d.id }}
              className={`block border-b border-slate-100 px-4 py-3.5 text-slate-800 no-underline ${d.id === id ? 'bg-blue-50' : ''}`}
            >
              <div className="flex justify-between gap-2 text-[15px]">
                <b className="truncate">{d.who}</b>
                <span className="shrink-0 text-[13px] text-slate-500">{formatWhen({ date: d.lastMessageAt })}</span>
              </div>
              <div className="mb-1.5 mt-0.5 truncate text-sm text-slate-600">{d.lastText}</div>
              <div className="flex gap-1.5">
                {d.hasLead && <Pill className={pillStyle.lead}>✓ заявка</Pill>}
                {d.hasOutOfBase && <Pill className={pillStyle.manager}>! менеджеру</Pill>}
                {d.hasAngry && <Pill className={pillStyle.angry}>× недоволен</Pill>}
              </div>
            </Link>
          ))}
        </nav>

        <section className={`${id ? '' : 'hidden md:block'} min-w-0 flex-[999_1_560px]`}>
          {id ? <Conversation id={id} /> : <Card className="p-5 text-slate-600">Выберите диалог слева.</Card>}
        </section>
      </div>
    </>
  )
}

/**
 * Индекс /start, с которого начался разговор, где случилось событие в момент at.
 * Нет at или разговор не перезапускали — undefined: диалог открывается с начала.
 */
const restartBefore = ({ messages, at }: { messages: { role: string; text: string; createdAt: Date }[]; at?: string }) => {
  if (!at) return undefined
  const time = new Date(at).getTime()
  const index = messages.findLastIndex((m) => m.role === 'client' && m.text === '/start' && m.createdAt.getTime() <= time)
  return index > 0 ? index : undefined
}

function Conversation({ id }: { id: string }) {
  const { at } = useSearch({ strict: false }) as { at?: string }
  const { data, error } = useQuery(orpc.dialogGet.queryOptions({ input: { id } }))
  if (error) return <Card className="p-5 text-red-700">Диалог не найден</Card>
  if (!data) return <Card className="p-5 text-slate-500">Загрузка…</Card>
  const { dialog, messages } = data
  return (
    <Card className="flex flex-col gap-3 p-5">
      <Link to="/dialogs" className="text-sm text-blue-700 no-underline md:hidden">← Все диалоги</Link>
      <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <b className="text-[17px]">{dialog.who}</b>
          <span className="text-sm text-slate-500"> · {formatWhen({ date: dialog.lastMessageAt })}</span>
        </div>
        <div className="text-sm text-slate-600">
          Разговор стоил {formatKgs({ usd: dialog.costUsd })} · {dialog.messageCount} сообщений
        </div>
      </div>
      <Chat
        anchor={restartBefore({ messages, at })}
        messages={messages.map((m) => ({
          role: m.role,
          text: m.text,
          replaced: m.replaced,
          originalText: m.originalText,
          detail: m.replacedDetail,
        }))}
      />
    </Card>
  )
}
