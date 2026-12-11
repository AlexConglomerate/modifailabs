import { readFileSync } from 'node:fs'
import { formatPriceKgs } from '@app/keys'
import type { ShopKnowledge } from '../../knowledge/shopKnowledge'
import { paths } from '../../paths'
import type { LeadDraft } from '../_validation/fields'

// Промпт собирается из файла базы: поменять базу = поменять knowledge/shop.json.
export const renderKnowledge = ({ knowledge }: { knowledge: ShopKnowledge }) => {
  const kgs = (value: number) => `${formatPriceKgs({ value })} ${knowledge.currency}`
  const products = knowledge.products.map((product) =>
    `- ${product.name} (productId: "${product.id}"): ${kgs(product.priceKgs)}, ` +
    (product.stock > 0 ? `в наличии ${product.stock} шт.` : 'нет в наличии (остаток 0)'),
  )
  return [
    'Товары:',
    ...products,
    `Доставка по городу ${knowledge.delivery.city}: ${kgs(knowledge.delivery.priceKgs)}, бесплатно от ${kgs(knowledge.delivery.freeFromKgs)}. В другие города доставки в базе нет.`,
    `Гарантия: ${knowledge.warranty.months} месяцев на всю технику.`,
    `Скидки: ${knowledge.discounts}`,
    'Больше никаких фактов о магазине в базе нет.',
  ].join('\n')
}

export const buildSystemPrompt = ({ knowledge, template = readFileSync(paths.systemPrompt, 'utf8') }: {
  knowledge: ShopKnowledge
  template?: string
}) =>
  template
    .replace('{{KNOWLEDGE}}', renderKnowledge({ knowledge }))
    .replaceAll('{{CITY}}', knowledge.delivery.city)
    .replaceAll('{{DELIVERY}}', formatPriceKgs({ value: knowledge.delivery.priceKgs }))
    .replaceAll('{{FREE_FROM}}', formatPriceKgs({ value: knowledge.delivery.freeFromKgs }))

/** Справка для модели о черновике заявки — чтобы спрашивать только недостающее. */
export const describeDraft = ({ draft, knowledge }: { draft: LeadDraft; knowledge: ShopKnowledge }) => {
  if (!draft.active) return 'Черновик заявки: клиент пока не оформляет покупку.'
  const items = draft.items.length
    ? draft.items
      .map((item) => {
        const name = knowledge.products.find((product) => product.id === item.productId)?.name ?? item.productId
        return `${name} × ${item.quantity ?? 'не названо (по умолчанию 1)'}`
      })
      .join(', ')
    : 'не выбран'
  return [
    'Черновик заявки (клиент оформляет покупку):',
    `- товары: ${items}`,
    `- имя: ${draft.name ?? 'нет'}`,
    `- телефон: ${draft.phone ?? 'нет'}`,
  ].join('\n')
}
