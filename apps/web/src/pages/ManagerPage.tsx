import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { keys } from '@app/keys'
import { orpc } from '../orpc'
import { markManagerSeen, useManagerSeenAt } from '../managerSeen'
import { Card, DialogLink, LinkButton, PageTitle, formatWhen } from '../ui'

const reasons = {
  out_of_base: { label: '! Вне базы', badge: 'border-amber-300 bg-amber-50 text-amber-700', card: 'border-amber-200' },
  angry: { label: '× Клиент недоволен', badge: 'border-red-300 bg-red-50 text-red-700', card: 'border-red-200' },
}

export function ManagerPage() {
  const { data: items = [] } = useQuery(orpc.managerList.queryOptions())
  // «Новые» считаем от визита, предшествующего этому.
  const previousSeen = useRef(useManagerSeenAt())

  useEffect(() => {
    markManagerSeen()
    return markManagerSeen
  }, [])

  const channel = keys.telegram.channelUrl

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.5">
        <PageTitle title="Менеджеру" text="Здесь бот не стал отвечать сам: вопрос вне базы или клиент недоволен. Новые сверху." />
        {items.length === 0 && <Card className="p-5 text-slate-600">Пока ничего: бот справляется сам.</Card>}
        {items.map((item) => {
          const r = reasons[item.reason]
          const isNew = item.createdAt.getTime() > previousSeen.current
          return (
            <Card key={item.id} className={`flex flex-col gap-2.5 px-5 py-[18px] ${r.card}`}>
              <div className="flex flex-wrap items-center gap-2.5 text-sm">
                <span className={`rounded-full border px-2.5 py-0.5 font-bold ${r.badge}`}>{r.label}</span>
                <span className="font-semibold">{item.who}</span>
                <span className="text-slate-500">{formatWhen({ date: item.createdAt })}</span>
                {isNew && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">новое</span>}
              </div>
              <div className="text-[15px]"><span className="text-slate-500">Клиент:</span> «{item.quote}»</div>
              <div className="text-[15px]"><span className="text-slate-500">Бот:</span> «{item.botReply}»</div>
              {item.detail && <div className="text-sm text-amber-700">{item.detail}</div>}
              <DialogLink chatId={item.chatId} at={item.createdAt}>Открыть диалог →</DialogLink>
            </Card>
          )
        })}
      </section>

      <aside className="flex flex-[1_1_320px] flex-col gap-3">
        <Card className="px-5 py-[18px]">
          <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">То же — в Telegram-канале</div>
          <div className="rounded-xl bg-slate-100 px-4 py-3.5 text-sm leading-normal">
            <div className="font-bold text-red-700">Клиент недоволен</div>
            <div>@timur_kg, 14:40</div>
            <div className="text-slate-700">«Сколько можно ждать ответа?? Вы вообще работаете или нет»</div>
            <div className="mt-1 text-blue-700">Открыть диалог</div>
          </div>
          <p className="mb-3.5 mt-3 text-sm leading-normal text-slate-600">
            Канал публичный: вступаете сами, если хотите получать такие сообщения на телефон. Туда же приходят новые заявки.
          </p>
          {channel ? (
            <a href={channel} target="_blank" rel="noreferrer" className="block rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold text-white no-underline">
              Вступить в канал
            </a>
          ) : (
            <>
              <button disabled className="block w-full rounded-lg bg-slate-300 px-4 py-3 font-semibold text-white">Вступить в канал</button>
              <p className="mb-0 mt-2 text-[13px] text-slate-500">Канал пока не настроен.</p>
            </>
          )}
        </Card>
        <div className="px-1 text-[13px] leading-normal text-slate-500">
          Цвет — причина: <b className="text-red-700">× недоволен</b>, <b className="text-amber-700">! вне базы</b>.
        </div>
      </aside>
    </div>
  )
}
