import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearch } from '@tanstack/react-router'
import { formatKgs } from '@app/keys'
import { orpc } from '../orpc'
import { useRealtimeEvent } from '../realtime/useRealtime'
import { Card, Chat, PageTitle, errorText, formatWhen } from '../ui'

export function ChecksPage() {
  const qc = useQueryClient()
  const { run: runParam } = useSearch({ strict: false }) as { run?: string }
  const { data: overview } = useQuery(orpc.evalOverview.queryOptions())
  const [picked, setPicked] = useState<string | null>(null)
  const [open, setOpen] = useState<string[]>([])
  const [live, setLive] = useState<Record<string, boolean>>({})

  const runningId = overview?.runningRunId ?? null
  const runs = [...(overview?.runs ?? [])].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
  const latestDone = runs.find((r) => r.status === 'done')
  const shownId = runParam ?? runningId ?? latestDone?.id
  const summaryRun = runs.find((r) => r.id === (runParam ?? latestDone?.id))

  const { data: runData } = useQuery({ ...orpc.evalRun.queryOptions({ input: { id: shownId ?? '' } }), enabled: !!shownId })

  const start = useMutation(
    orpc.evalStart.mutationOptions({
      onSuccess: () => {
        setLive({})
        void qc.invalidateQueries({ queryKey: orpc.evalOverview.key() })
      },
    }),
  )

  useRealtimeEvent('eval:case', ({ payload }) => setLive((l) => ({ ...l, [`${payload.runId}:${payload.caseId}`]: payload.passed })))

  if (!overview) return <PageTitle title="Проверки" text="Загрузка…" />

  const models = overview.models
  const model = models.find((m) => m.id === picked) ?? models.find((m) => m.canRun) ?? models[0]
  const modelLabel = (id: string) => models.find((m) => m.id === id)?.label ?? id
  const results = new Map((runData?.results ?? []).filter(() => runData?.run.id === shownId).map((r) => [r.caseId, r]))
  const status = (caseId: string): boolean | undefined => results.get(caseId)?.passed ?? live[`${shownId}:${caseId}`]

  const groups = [...new Set(overview.cases.map((c) => c.group))]
  const doneCount = overview.cases.filter((c) => status(c.id) !== undefined).length
  const { budget } = overview
  const total = summaryRun?.total ?? 0
  const allPassed = summaryRun && summaryRun.passed === total

  return (
    <>
      <PageTitle
        title="Проверки"
        text={`${overview.cases.length} заготовленных разговоров с ботом. Нейросеть-проверяющий сверяет каждый ответ с ожиданием и объясняет вердикт.`}
      />

      <Card className="flex flex-wrap items-center gap-x-8 gap-y-6 rounded-2xl p-6">
        <div className="flex flex-[1_1_300px] flex-col gap-1.5">
          {summaryRun ? (
            <>
              <div className={`text-[34px] font-bold ${allPassed ? 'text-green-700' : 'text-red-700'}`}>
                {allPassed ? '✓' : '×'} {summaryRun.passed} из {total} прошли
              </div>
              <div className="text-[15px] text-slate-600">
                {runParam ? 'Прогон' : 'Последний прогон'} {formatWhen({ date: summaryRun.startedAt })} · модель «{modelLabel(summaryRun.model)}» · прогон стоил{' '}
                {formatKgs({ usd: summaryRun.costUsd })}
              </div>
              <div className="mt-2 text-lg font-semibold">
                1 000 таких диалогов ≈ {formatKgs({ usd: summaryRun.thousandDialogsUsd })}
              </div>
            </>
          ) : (
            <div className="text-xl font-semibold text-slate-600">Прогонов пока не было</div>
          )}
        </div>

        <div className="flex flex-[1.6_1_480px] flex-col gap-3">
          <div className="text-[13px] font-semibold text-slate-500">Модель для прогона</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {models.map((m) => (
              <button
                key={m.id}
                onClick={() => setPicked(m.id)}
                className={`min-h-14 cursor-pointer rounded-[10px] px-3 py-2 text-left text-[15px] font-semibold ${
                  m.id === model?.id ? 'border-2 border-blue-600 bg-blue-50 text-blue-700' : 'border border-slate-300 bg-white text-slate-800'
                }`}
              >
                {m.label}
                <span className="mt-0.5 block text-xs font-normal text-slate-500">{m.hint}</span>
                <span className="block text-xs font-normal text-slate-500">≈ {formatKgs({ usd: m.estimateUsd })} за прогон</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <button
              disabled={!model || !model.canRun || !!runningId || start.isPending}
              onClick={() => model && start.mutate({ model: model.id })}
              className="cursor-pointer rounded-lg border-0 bg-blue-600 px-[22px] py-[13px] text-base font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Запустить проверки
            </button>
            <span className="text-sm text-slate-600">
              Осталось на проверки: <b>{formatKgs({ usd: budget.remainingUsd, unit: false })} из {formatKgs({ usd: budget.limitUsd })}</b>
            </span>
          </div>
          {model && !model.canRun && !runningId && budget.remainingUsd < model.estimateUsd && (
            <div className="text-sm font-medium text-red-700">Бюджет на проверки исчерпан</div>
          )}
          {start.error && <div className="text-sm font-medium text-red-700">{errorText({ error: start.error })}</div>}
          {runningId ? (
            <div className="text-sm text-slate-600">
              Идёт прогон: {doneCount} из {overview.cases.length}
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${(doneCount / overview.cases.length) * 100}%` }} />
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-slate-500">Во время прогона разговоры загораются ✓ или × по одному.</div>
          )}
        </div>
      </Card>

      {runParam && (
        <div className="text-sm text-slate-600">
          Показан прогон из истории. <Link to="/checks" search={{}} className="text-blue-700 no-underline">К последнему →</Link>
        </div>
      )}

      <Card className="overflow-hidden rounded-2xl">
        {groups.map((group) => {
          const cases = overview.cases.filter((c) => c.group === group)
          const finished = cases.filter((c) => status(c.id) !== undefined)
          const passed = cases.filter((c) => status(c.id) === true).length
          const ok = finished.length === cases.length && passed === cases.length
          const failed = finished.length > passed
          const isOpen = open.includes(group)
          const mark = finished.length < cases.length && !failed ? '' : ok ? '✓' : '×'
          return (
            <div key={group} className="border-b border-slate-100 last:border-b-0">
              <button
                onClick={() => setOpen((o) => (isOpen ? o.filter((g) => g !== group) : [...o, group]))}
                className={`flex w-full cursor-pointer flex-wrap items-baseline gap-x-4 border-0 px-5 py-4 text-left ${isOpen ? 'bg-slate-50' : 'bg-white'}`}
              >
                <span className="flex-1 text-base font-semibold">{mark} {group}</span>
                <span className={`font-semibold ${failed ? 'text-red-700' : ok ? 'text-green-700' : 'text-slate-500'}`}>{passed} / {cases.length}</span>
                <span className="text-slate-400">{isOpen ? '▾' : '▸'}</span>
              </button>
              {isOpen && (
                <div className="flex flex-wrap gap-4 bg-slate-50 p-5">
                  {cases.map((c) => {
                    const r = results.get(c.id)
                    const s = status(c.id)
                    return (
                      <article key={c.id} className="flex flex-[1_1_440px] flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex justify-between gap-3 text-sm">
                          <b>{c.title}</b>
                          <span className={`font-bold ${s === undefined ? 'text-slate-400' : s ? 'text-green-700' : 'text-red-700'}`}>
                            {s === undefined ? (runningId ? '… идёт' : '—') : s ? '✓ прошла' : '× не прошла'}
                          </span>
                        </div>
                        {r && (
                          <>
                            <Chat messages={r.transcript} />
                            <Sandbox sandbox={r.sandbox} />
                            <div className="border-t border-slate-100 pt-2.5 text-sm text-slate-600">
                              <b className="text-slate-800">Ожидали:</b> {r.expect}
                              <br />
                              <b className="text-slate-800">{r.passed ? 'Почему прошла:' : 'Почему не прошла:'}</b> {r.judgeReason}
                              {r.checkFailures.length > 0 && (
                                <ul className="m-0 mt-1 pl-5 text-red-700">
                                  {r.checkFailures.map((f, i) => <li key={i}>{f}</li>)}
                                </ul>
                              )}
                            </div>
                          </>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </Card>

      <section className="flex flex-col gap-2.5">
        <h2 className="mb-0 mt-2 text-xl font-bold">Прошлые прогоны</h2>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[15px]">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[13px] text-slate-500">
                {['Когда', 'Модель', 'Результат', 'Прогон стоил', '1 000 диалогов', 'Откуда', ''].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => {
                const good = r.passed === r.total
                return (
                  <tr key={r.id} className={`border-b border-slate-100 ${r.id === shownId ? 'bg-blue-50' : ''}`}>
                    <td className="px-4 py-3">{formatWhen({ date: r.startedAt })}</td>
                    <td className="px-4 py-3">{modelLabel(r.model)}</td>
                    <td className={`px-4 py-3 font-semibold ${r.status === 'done' ? (good ? 'text-green-700' : 'text-red-700') : 'text-slate-500'}`}>
                      {r.status === 'running' ? 'идёт…' : r.status === 'failed' ? 'ошибка' : `${good ? '✓' : '×'} ${r.passed} / ${r.total}`}
                    </td>
                    <td className="px-4 py-3">{formatKgs({ usd: r.costUsd })}</td>
                    <td className="px-4 py-3">≈ {formatKgs({ usd: r.thousandDialogsUsd })}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{r.source === 'cli' ? 'CLI' : 'сайт'}</td>
                    <td className="px-4 py-3 text-sm">
                      {r.id === shownId ? (
                        <span className="text-slate-500">открыт</span>
                      ) : (
                        <Link to="/checks" search={{ run: r.id }} className="font-medium text-blue-700 no-underline">Открыть →</Link>
                      )}
                    </td>
                  </tr>
                )
              })}
              {runs.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-4 text-slate-500">Прогонов пока нет.</td></tr>
              )}
            </tbody>
          </table>
        </Card>
      </section>
    </>
  )
}

type SandboxData = {
  leads: { itemsText: string; name: string; phone: string; note: string | null }[]
  managerItems: { reason: string; quote: string }[]
}

/** Что попало в песочницу: заявки и сигналы менеджеру. */
function Sandbox({ sandbox }: { sandbox: SandboxData }) {
  if (!sandbox.leads.length && !sandbox.managerItems.length) return null
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
      {sandbox.leads.map((l, i) => (
        <div key={`l${i}`}>
          <b className="text-green-700">Заявка:</b> {l.name}, {l.phone}, {l.itemsText}
          {l.note && <span className="text-amber-700"> · {l.note}</span>}
        </div>
      ))}
      {sandbox.managerItems.map((m, i) => (
        <div key={`m${i}`}>
          <b className="text-amber-700">Менеджеру ({m.reason === 'angry' ? 'недоволен' : 'вне базы'}):</b> «{m.quote}»
        </div>
      ))}
    </div>
  )
}
