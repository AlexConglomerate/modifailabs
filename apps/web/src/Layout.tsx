import { botUrl } from './botUrl'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { keys } from '@app/keys'
import { orpc } from './orpc'
import { RealtimeSync, useRealtimeEvent } from './realtime/useRealtime'
import { useManagerSeenAt } from './managerSeen'

const navClass = 'flex items-center gap-1.5 rounded-lg px-3.5 py-3 text-[15px] text-slate-600 no-underline'
const activeClass = { className: 'bg-blue-50 !font-semibold !text-blue-700' }

/** События сервера → перечитать нужные запросы. */
function RealtimeInvalidate() {
  const qc = useQueryClient()
  const inv = (...ks: { key: () => readonly unknown[] }[]) => ks.forEach((k) => void qc.invalidateQueries({ queryKey: k.key() }))
  useRealtimeEvent('lead:new', () => inv(orpc.leadList, orpc.dialogList, orpc.dialogGet))
  useRealtimeEvent('manager:new', () => inv(orpc.managerList, orpc.dialogList, orpc.dialogGet))
  useRealtimeEvent('dialog:message', () => inv(orpc.dialogList, orpc.dialogGet))
  useRealtimeEvent('eval:case', () => inv(orpc.evalRun))
  useRealtimeEvent('eval:done', () => inv(orpc.evalOverview, orpc.evalRun))
  return null
}

function ManagerBadge() {
  const { data } = useQuery(orpc.managerList.queryOptions())
  const seenAt = useManagerSeenAt()
  const onPage = useRouterState({ select: (s) => s.location.pathname === keys.pages.manager })
  const count = onPage ? 0 : (data ?? []).filter((i) => i.createdAt.getTime() > seenAt).length
  if (!count) return null
  return <span className="rounded-full bg-red-100 px-1.5 text-xs font-bold text-red-700">{count}</span>
}

export function Layout() {
  return (
    <div className="min-h-screen">
      <RealtimeSync />
      <RealtimeInvalidate />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-7 gap-y-3 px-6 py-2.5">
          <div className="text-[17px] font-bold">
            Магазин техники <span className="font-medium text-slate-500">· AI-бот</span>
          </div>
          <nav className="flex flex-wrap gap-1">
            <Link to="/" activeOptions={{ exact: true }} activeProps={activeClass} className={navClass}>
              Заявки
            </Link>
            <Link to="/manager" activeProps={activeClass} className={navClass}>
              Менеджеру <ManagerBadge />
            </Link>
            <Link to="/checks" activeProps={activeClass} className={navClass}>
              Проверки
            </Link>
            <Link to="/dialogs" activeProps={activeClass} className={navClass}>
              Диалоги
            </Link>
            <Link to="/products" activeProps={activeClass} className={navClass}>
              Товары
            </Link>
          </nav>
          <div className="ml-auto flex gap-5 text-sm font-medium">
            <a href={botUrl()} target="_blank" rel="noreferrer" className="text-blue-700 no-underline">
              Открыть бота →
            </a>
            {keys.telegram.channelUrl && (
              <a href={keys.telegram.channelUrl} target="_blank" rel="noreferrer" className="text-blue-700 no-underline">
                Канал менеджера →
              </a>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1180px] flex-col gap-5 px-4 pb-12 pt-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
