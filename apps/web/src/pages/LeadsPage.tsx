import { botUrl } from '../botUrl'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { keys } from '@app/keys'
import { orpc } from '../orpc'
import { useRealtimeEvent } from '../realtime/useRealtime'
import { Card, DialogLink, LinkButton, PageTitle, formatWhen } from '../ui'

export function LeadsPage() {
  const { data: leads = [], isLoading } = useQuery(orpc.leadList.queryOptions())
  const [fresh, setFresh] = useState<string[]>([])

  useRealtimeEvent('lead:new', ({ payload }) => {
    setFresh((ids) => [...ids, payload.leadId])
    setTimeout(() => setFresh((ids) => ids.filter((id) => id !== payload.leadId)), 8000)
  })

  const mark = (id: string) => fresh.includes(id)
  const Note = ({ note }: { note: string | null }) =>
    note ? <span className="mt-0.5 block text-[13px] font-medium text-amber-700">! {note}</span> : null

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <PageTitle title="Заявки" text="Бот записывает сюда клиента, который хочет купить. Новые появляются сами, без перезагрузки." />
        <div className="text-sm text-slate-600">{leads.length} заявок</div>
      </div>

      {!isLoading && leads.length === 0 && (
        <Card className="border-dashed p-5">
          <div className="mb-1.5 text-[17px] font-semibold">Заявок пока нет</div>
          <p className="mb-3.5 mt-0 text-[15px] text-slate-600">
            Заявок пока нет. Напишите боту „хочу купить Z5“ — заявка появится здесь сама
          </p>
          <LinkButton href={botUrl()}>Открыть бота в Telegram</LinkButton>
        </Card>
      )}

      {leads.length > 0 && (
        <>
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[13px] text-slate-500">
                  {['Когда', 'Имя', 'Телефон', 'Товар', 'Что сказал бот', ''].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className={`border-b border-slate-100 transition-colors duration-1000 ${mark(l.id) ? 'bg-green-50' : ''}`}>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {formatWhen({ date: l.createdAt })}
                      {mark(l.id) && <span className="ml-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">новая</span>}
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{l.name}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="text-blue-700 no-underline">{l.phone}</a>
                    </td>
                    <td className="px-4 py-3.5">{l.itemsText}</td>
                    <td className="px-4 py-3.5 text-slate-600">{l.summary}<Note note={l.note} /></td>
                    <td className="whitespace-nowrap px-4 py-3.5"><DialogLink chatId={l.chatId} at={l.createdAt} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="flex flex-col gap-3 md:hidden">
            {leads.map((l) => (
              <Card key={l.id} className={`flex flex-col gap-1.5 p-4 ${mark(l.id) ? '!bg-green-50' : ''}`}>
                <div className="flex justify-between text-sm text-slate-500">
                  <span>{formatWhen({ date: l.createdAt })}</span>
                  {mark(l.id) && <span className="font-bold text-green-700">новая</span>}
                </div>
                <div className="font-semibold">{l.name}</div>
                <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="text-blue-700 no-underline">{l.phone}</a>
                <div>{l.itemsText}</div>
                <div className="text-sm text-slate-600">{l.summary}<Note note={l.note} /></div>
                <DialogLink chatId={l.chatId} at={l.createdAt} />
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  )
}
