import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import { deliveryPrice } from './order'
import { phoneDigits } from './phone'

// Второй слой защиты от выдумок: каждое число в ответе модели должно быть разрешённым.
// Разрешено: цены и остатки из базы, доставка и порог, гарантия, цена × количество,
// сумма товаров заказа (± доставка, остаток до бесплатной доставки), числа, которые
// назвал сам клиент (количество, телефон). Любое другое число или процент — ответ не уходит.

const PHONE_LIKE = /\+?\d[\d\s\-()]{6,}\d/g
// Коды товаров и прочие «буквы+цифры» (Z5, B10) — это названия, не числа.
const CODE_LIKE = /[A-Za-zА-Яа-яЁё]+-?\d+/g
const NUMBER = /\d{1,3}(?:[   ]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g
const SMALL_COUNTS = [0, 1, 2, 3]

const parseNumber = ({ text }: { text: string }) => Number(text.replace(/[   ]/g, '').replace(',', '.'))

/** Все числа текста (для чисел клиента): телефоны тоже разбираются как числа. */
export const extractNumbers = ({ text }: { text: string }): number[] =>
  [...text.replace(CODE_LIKE, ' ').matchAll(NUMBER)].map((match) => parseNumber({ text: match[0] }))

const extractPhones = ({ text }: { text: string }) =>
  [...text.matchAll(PHONE_LIKE)].map((match) => phoneDigits({ phone: match[0] })).filter((digits) => digits.length >= 9)

/** Множество разрешённых чисел для ответа в этом диалоге. */
export const allowedNumbers = ({ knowledge, clientTexts, quantities = [] }: {
  knowledge: ShopKnowledge
  clientTexts: string[]
  quantities?: number[]
}): Set<number> => {
  const clientNumbers = clientTexts.flatMap((text) => extractNumbers({ text }))
  const allowed = new Set<number>([
    ...SMALL_COUNTS,
    ...clientNumbers,
    knowledge.delivery.priceKgs,
    knowledge.delivery.freeFromKgs,
    knowledge.warranty.months,
    ...knowledge.products.flatMap((product) => [product.priceKgs, product.stock]),
  ])

  // Количества для сумм: маленькие, названные клиентом и из черновика заявки.
  const qty = [...new Set([...SMALL_COUNTS, ...quantities, ...clientNumbers.filter((n) => Number.isInteger(n) && n > 0 && n <= 100)])]
  const combos = knowledge.products.reduce<number[]>(
    (sums, product) => sums.flatMap((sum) => qty.map((q) => sum + product.priceKgs * q)),
    [0],
  )
  for (const subtotal of combos) {
    if (subtotal === 0) continue
    allowed.add(subtotal)
    allowed.add(subtotal + deliveryPrice({ knowledge, subtotal }))
    allowed.add(subtotal + knowledge.delivery.priceKgs)
    if (subtotal < knowledge.delivery.freeFromKgs) allowed.add(knowledge.delivery.freeFromKgs - subtotal)
  }
  return allowed
}

export interface NumberCheck {
  ok: boolean
  /** Что именно не прошло — для журнала и причины в очереди менеджера. */
  unknown: string[]
}

export const checkNumbers = ({ reply, knowledge, clientTexts, quantities = [] }: {
  reply: string
  knowledge: ShopKnowledge
  clientTexts: string[]
  quantities?: number[]
}): NumberCheck => {
  const unknown: string[] = []
  const clientPhones = clientTexts.flatMap((text) => extractPhones({ text }))
  const samePhone = (digits: string) =>
    clientPhones.some((client) => client.slice(-9) === digits.slice(-9))

  // 1. Телефоны: только номер, который назвал клиент.
  const withoutPhones = reply.replace(PHONE_LIKE, (match) => {
    const digits = phoneDigits({ phone: match })
    if (digits.length < 9) return match
    if (!samePhone(digits)) unknown.push(match.trim())
    return ' '
  })

  // 2. Проценты — в базе их нет (скидок нет), значит любой процент выдуман.
  const withoutPercents = withoutPhones.replace(/\d+(?:[.,]\d+)?\s*%/g, (match) => {
    unknown.push(match.trim())
    return ' '
  })

  // 3. Остальные числа сверяем с разрешённым множеством.
  const allowed = allowedNumbers({ knowledge, clientTexts, quantities })
  for (const match of withoutPercents.replace(CODE_LIKE, ' ').matchAll(NUMBER)) {
    if (!allowed.has(parseNumber({ text: match[0] }))) unknown.push(match[0])
  }

  return { ok: unknown.length === 0, unknown }
}
