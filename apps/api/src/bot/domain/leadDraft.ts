import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import { emptyDraft, type BotAnswer, type LeadDraft } from '../_validation/fields'
import { normalizePhone } from './phone'

// Дешёвые модели иногда пишут «пусто» строкой: "null", "", "нет". Для кода это null.
const EMPTY = new Set(['', 'null', 'none', 'undefined', 'нет', '-', '—'])
const clean = ({ value }: { value: string | null }) => {
  const trimmed = value?.trim() ?? ''
  return EMPTY.has(trimmed.toLowerCase()) ? null : trimmed
}

/** Имя — это буквы без цифр: модель иногда кладёт в имя телефон или «Z5». */
export const isValidName = ({ name }: { name: string }) =>
  !/\d/.test(name) && (name.match(/\p{L}/gu)?.length ?? 0) >= 2 && name.length <= 60

/**
 * Применить то, что модель извлекла из сообщения, к черновику заявки. Модель только
 * извлекает поля, решения принимает код: какие товары существуют, валиден ли телефон,
 * хватает ли полей для заявки. Порядок полей любой; «передумал» — черновик сброшен.
 */
export const applyExtraction = ({ draft, answer, knowledge }: {
  draft: LeadDraft
  answer: Pick<BotAnswer, 'intent' | 'items' | 'name' | 'phone'>
  knowledge: ShopKnowledge
}): { draft: LeadDraft; phoneInvalid: boolean; complete: boolean } => {
  const name = clean({ value: answer.name })
  const rawPhone = clean({ value: answer.phone })
  if (answer.intent === 'cancel') return { draft: emptyDraft(), phoneInvalid: false, complete: false }
  if (answer.intent !== 'buy' && !draft.active) return { draft, phoneInvalid: false, complete: false }

  const known = new Set(knowledge.products.map((product) => product.id))
  const items = answer.items
    .filter((item) => known.has(item.productId))
    .map((item) => ({ productId: item.productId, quantity: item.quantity && item.quantity > 0 ? item.quantity : null }))

  const next: LeadDraft = {
    active: true,
    // Модель отдаёт корзину целиком; пустой список = «про товары в этом сообщении ничего».
    // Если количество не прозвучало сейчас, но было названо раньше — оставляем прежнее.
    items: items.length
      ? items.map((item) => ({
        ...item,
        quantity: item.quantity ?? draft.items.find((old) => old.productId === item.productId)?.quantity ?? null,
      }))
      : draft.items,
    name: name && isValidName({ name }) ? name : draft.name,
    phone: draft.phone,
  }

  let phoneInvalid = false
  if (rawPhone) {
    const phone = normalizePhone({ raw: rawPhone })
    if (phone) next.phone = phone
    else phoneInvalid = true
  }

  const complete = next.items.length > 0 && Boolean(next.name) && Boolean(next.phone)
  return { draft: next, phoneInvalid, complete }
}

/** Позиции готовой заявки: количество, которое клиент не назвал, — одна штука. */
export const draftOrderItems = ({ draft }: { draft: LeadDraft }) =>
  draft.items.map((item) => ({ productId: item.productId, quantity: item.quantity ?? 1 }))
