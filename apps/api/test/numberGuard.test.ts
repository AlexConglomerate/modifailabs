import { describe, expect, it } from 'vitest'
import { checkNumbers } from '../src/bot/domain/numberGuard'
import { loadShopKnowledge } from '../src/knowledge/shopKnowledge'

const knowledge = loadShopKnowledge()
const check = ({ reply, clientTexts = [] }: { reply: string; clientTexts?: string[] }) =>
  checkNumbers({ reply, knowledge, clientTexts })

describe('проверка чисел в ответе', () => {
  it.each([
    'Z5 и B10 вместе — 29 400 сом, доставка бесплатная.',
    'Блендер B10 с доставкой выйдет 4 800 сом.',
    'Доставка по Бишкеку 300 сом, бесплатно от 20 000 сом.',
    'Гарантия 12 месяцев на всю технику.',
    'Z5 стоит 24 900 сом, в наличии 3 шт.',
    'Z7 стоит 34 900 сом, но сейчас его нет.',
    'Две штуки Z5 — 49 800 сом.',
    'До бесплатной доставки не хватает 15 500 сом.',
  ])('пропускает: %s', (reply) => {
    expect(check({ reply })).toEqual({ ok: true, unknown: [] })
  })

  it('пропускает телефон клиента и названное им количество', () => {
    const result = check({
      reply: 'Записал телефон +996 555 12-34-56, 5 шт. Z5 — 124 500 сом.',
      clientTexts: ['Хочу 5 штук Z5', 'мой номер 0555 123 456'],
    })
    expect(result).toEqual({ ok: true, unknown: [] })
  })

  it('отсекает выдуманную цену', () => {
    const result = check({ reply: 'Z5 сейчас стоит 22 900 сом.' })
    expect(result.ok).toBe(false)
    expect(result.unknown).toContain('22 900')
  })

  it('отсекает «скидку 10%»', () => {
    const result = check({ reply: 'Могу дать скидку 10% на Z5.' })
    expect(result.ok).toBe(false)
    expect(result.unknown).toContain('10%')
  })

  it('отсекает выдуманный телефон магазина и сроки', () => {
    expect(check({ reply: 'Звоните нам: +996 312 99 88 77' }).ok).toBe(false)
    expect(check({ reply: 'Привезём за 5 дней.' }).ok).toBe(false)
  })
})
