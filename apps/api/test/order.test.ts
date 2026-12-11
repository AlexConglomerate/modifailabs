import { describe, expect, it } from 'vitest'
import { computeOrder, deliveryPrice } from '../src/bot/domain/order'
import { normalizePhone } from '../src/bot/domain/phone'
import { loadShopKnowledge } from '../src/knowledge/shopKnowledge'

const knowledge = loadShopKnowledge()

describe('доставка', () => {
  it('19 999 → 300, 20 000 → бесплатно', () => {
    expect(deliveryPrice({ knowledge, subtotal: 19_999 })).toBe(300)
    expect(deliveryPrice({ knowledge, subtotal: 20_000 })).toBe(0)
  })

  it('B10 с доставкой — 4 800, Z5 + B10 — 29 400 без доставки', () => {
    expect(computeOrder({ knowledge, items: [{ productId: 'b10', quantity: 1 }] }).total).toBe(4_800)
    const both = computeOrder({ knowledge, items: [{ productId: 'z5', quantity: 1 }, { productId: 'b10', quantity: 1 }] })
    expect(both.total).toBe(29_400)
    expect(both.delivery).toBe(0)
  })
})

describe('нормализация телефона', () => {
  it.each([
    ['+996555123456', '+996 555 12-34-56'],
    ['+996 555 123 456', '+996 555 12-34-56'],
    ['996555123456', '+996 555 12-34-56'],
    ['0555 123 456', '+996 555 12-34-56'],
    ['0 (700) 11-22-33', '+996 700 11-22-33'],
    ['+7 912 345 67 89', '+79123456789'],
  ])('%s → %s', (raw, expected) => {
    expect(normalizePhone({ raw })).toBe(expected)
  })

  it.each(['12345', '555123456', '+99655512345', 'позвоните мне', '+1 23', ''])('отклоняет «%s»', (raw) => {
    expect(normalizePhone({ raw })).toBeNull()
  })
})
