import { formatPriceKgs } from '@app/keys'
import { findProduct, type ShopKnowledge } from '../../knowledge/shopKnowledge'

export interface OrderItem {
  productId: string
  quantity: number
}

/** Доставка по базе: бесплатно от порога включительно (19 999 → 300, 20 000 → 0). */
export const deliveryPrice = ({ knowledge, subtotal }: { knowledge: ShopKnowledge; subtotal: number }) =>
  subtotal >= knowledge.delivery.freeFromKgs ? 0 : knowledge.delivery.priceKgs

/** Сумма заказа, доставка и пометки о наличии — всё кодом, из базы. */
export const computeOrder = ({ knowledge, items }: { knowledge: ShopKnowledge; items: OrderItem[] }) => {
  const lines = items.map((item) => {
    const product = findProduct({ knowledge, productId: item.productId })
    if (!product) throw new Error(`Unknown product ${item.productId}`)
    return { product, quantity: item.quantity, sum: product.priceKgs * item.quantity }
  })
  const subtotal = lines.reduce((acc, line) => acc + line.sum, 0)
  const delivery = deliveryPrice({ knowledge, subtotal })

  const notes = lines.flatMap(({ product, quantity }) => {
    if (product.stock === 0) return [`${product.name}: нет в наличии — менеджер уточнит срок`]
    if (quantity > product.stock) {
      return [`${product.name}: в наличии ${product.stock} шт., заказано ${quantity} — менеджер уточнит срок`]
    }
    return []
  })

  const itemsText = lines.map(({ product, quantity }) => `${product.name} × ${quantity}`).join(', ')
  const deliveryText = delivery === 0
    ? `доставка по ${knowledge.delivery.city === 'Бишкек' ? 'Бишкеку' : knowledge.delivery.city} бесплатно`
    : `доставка ${formatPriceKgs({ value: delivery })} ${knowledge.currency}`
  const summary =
    `Сумма ${formatPriceKgs({ value: subtotal })} ${knowledge.currency}, ${deliveryText}` +
    (delivery ? `, итого ${formatPriceKgs({ value: subtotal + delivery })} ${knowledge.currency}` : '')

  return { lines, subtotal, delivery, total: subtotal + delivery, notes, itemsText, summary }
}
