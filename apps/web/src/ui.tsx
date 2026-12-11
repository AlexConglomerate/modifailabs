import { type ReactNode, useEffect, useRef } from 'react'
import { Link } from '@tanstack/react-router'

const pad = (n: number) => String(n).padStart(2, '0')

/** Сегодня — «14:32», раньше — «11.12, 14:32». */
export const formatWhen = ({ date }: { date: Date }): string => {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  const now = new Date()
  const today = date.toDateString() === now.toDateString()
  return today ? time : `${pad(date.getDate())}.${pad(date.getMonth() + 1)}, ${time}`
}

export const errorText = ({ error }: { error: unknown }): string =>
  error instanceof Error ? error.message : 'Что-то пошло не так'

export function PageTitle({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h1 className="mb-1.5 text-[30px] font-bold">{title}</h1>
      <p className="m-0 text-[15px] text-slate-600">{text}</p>
    </div>
  )
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-slate-200 bg-white ${className}`}>{children}</div>
)

export const Pill = ({ children, className }: { children: ReactNode; className: string }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>{children}</span>
)

export const pillStyle = {
  lead: 'bg-green-100 text-green-700',
  manager: 'bg-amber-50 text-amber-700',
  angry: 'bg-red-50 text-red-700',
}

export const LinkButton = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-block rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold text-white no-underline hover:bg-blue-700"
  >
    {children}
  </a>
)

/** at — момент события (заявки, обращения): диалог откроется на разговоре, в котором оно случилось. */
export const DialogLink = ({ chatId, at, children = 'Диалог →' }: { chatId: string; at?: Date; children?: ReactNode }) => (
  <Link
    to="/dialogs/$id"
    params={{ id: chatId }}
    search={at ? { at: at.toISOString() } : {}}
    className="text-sm font-medium text-blue-700 no-underline hover:text-blue-900">
    {children}
  </Link>
)

export type ChatMessage = {
  role: 'client' | 'bot' | 'event'
  text: string
  replaced?: boolean
  originalText?: string | null
  detail?: string | null
}

/**
 * Переписка пузырями: клиент слева, бот справа, события по центру.
 * anchor — индекс сообщения, к которому прокрутить страницу при открытии.
 */
export function Chat({ messages, anchor }: { messages: ChatMessage[]; anchor?: number }) {
  const anchorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    anchorRef.current?.scrollIntoView({ block: 'start' })
  }, [anchor])

  return (
    <div className="flex flex-col gap-2.5">
      {messages.map((m, i) => {
        if (m.role === 'event') {
          const style = m.text.includes('заявка')
            ? 'border-green-300 bg-green-50 text-green-700'
            : m.text.includes('менеджеру')
              ? 'border-amber-200 bg-amber-50 text-amber-700'
              : 'border-slate-200 bg-slate-50 text-slate-500'
          return (
            <div
              key={i}
              ref={i === anchor ? anchorRef : undefined}
              className={`scroll-mt-4 self-center rounded-full border px-3 py-1 text-[13px] font-semibold ${style}`}
            >
              {m.text}
            </div>
          )
        }
        const client = m.role === 'client'
        return (
          <div
            key={i}
            ref={i === anchor ? anchorRef : undefined}
            className={`scroll-mt-4 max-w-[80%] whitespace-pre-wrap px-3.5 py-2.5 text-[15px] ${
              client ? 'self-start rounded-[14px_14px_14px_4px] bg-slate-100' : 'self-end rounded-[14px_14px_4px_14px] bg-blue-100'
            }`}
          >
            {m.text}
            {m.replaced && (
              <details className="mt-1.5 text-xs text-amber-700">
                <summary className="cursor-pointer" title={m.originalText ?? undefined}>
                  ответ модели заменён проверкой чисел
                </summary>
                {m.detail && <div className="mt-1">{m.detail}</div>}
                {m.originalText && <div className="mt-1 text-slate-600">Было: {m.originalText}</div>}
              </details>
            )}
          </div>
        )
      })}
    </div>
  )
}
