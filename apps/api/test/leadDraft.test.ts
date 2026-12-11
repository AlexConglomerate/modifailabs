import { describe, expect, it } from 'vitest'
import { scriptedLlm } from './fakeLlm'
import { sandboxUseCase } from './useCase'

// Заглушка «как хорошая модель»: извлекает поля из текста примитивными правилами.
const extractor = ({ message }: { message: string }) => {
  const text = message.toLowerCase()
  const items = [
    ...(text.includes('z5') ? [{ productId: 'z5', quantity: Number(text.match(/(\d+)\s*шт/)?.[1]) || null }] : []),
    ...(text.includes('z7') ? [{ productId: 'z7', quantity: null }] : []),
    ...(text.includes('блендер') || text.includes('b10') ? [{ productId: 'b10', quantity: null }] : []),
  ]
  const phone = message.match(/\+?\d[\d\s()-]{3,}\d/)?.[0] ?? null
  const name = message.match(/(?:зовут|[Яя])\s+([А-ЯЁ][а-яё]+)/)?.[1] ?? (/^[А-ЯЁ][а-яё]+$/.test(message.trim()) ? message.trim() : null)
  const cancel = text.includes('передумал')
  return {
    reply: 'Напишите имя и телефон.',
    intent: cancel ? ('cancel' as const) : text.includes('хочу') || items.length || phone || name ? ('buy' as const) : ('none' as const),
    items: cancel ? [] : items,
    name,
    phone,
  }
}

describe('черновик заявки', () => {
  it('имя, потом телефон → заявка кодом, подтверждение шаблоном', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу купить Z5')
    await say('Айбек')
    const result = await say('+996 555 123 456')
    expect(result.leadId).toBeTruthy()
    expect(result.reply).toContain('Записал: Айбек, +996 555 12-34-56, Робот-пылесос Z5 × 1. Менеджер свяжется с вами.')
    expect(store.events.leads).toHaveLength(1)
    expect(store.events.leads[0].note).toBeNull()
    expect(store.events.channelPosts.map((post) => post.kind)).toEqual(['lead'])
    expect(store.draft.active).toBe(false)
  })

  it('телефон раньше имени', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу блендер, мой номер 0555 123 456')
    expect(store.events.leads).toHaveLength(0)
    await say('Меня зовут Айгуль')
    expect(store.events.leads).toEqual([expect.objectContaining({ name: 'Айгуль', phone: '+996 555 12-34-56', itemsText: 'Блендер B10 × 1' })])
  })

  it('телефон в поле имени не принимается за имя', async () => {
    const { llm } = scriptedLlm({
      script: ({ message }) => message.includes('блендер')
        ? { intent: 'buy', items: [{ productId: 'b10', quantity: null }], name: '0555 123 456', phone: '0555 123 456' }
        : { intent: 'buy', name: 'Айгуль' },
    })
    const { say, store } = sandboxUseCase({ llm })
    await say('Хочу блендер, мой номер 0555 123 456')
    expect(store.events.leads).toHaveLength(0)
    await say('Меня зовут Айгуль')
    expect(store.events.leads).toEqual([expect.objectContaining({ name: 'Айгуль', phone: '+996 555 12-34-56' })])
  })

  it('кривой телефон → просьба ещё раз шаблоном, заявки нет', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу Z5')
    await say('Нурлан')
    const result = await say('12345')
    expect(result.reply).toContain('в номере ошибка')
    expect(store.events.leads).toHaveLength(0)
    await say('0700 112 233')
    expect(store.events.leads[0].phone).toBe('+996 700 11-22-33')
  })

  it('Z7 нет в наличии → заявка с пометкой', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу Z7')
    await say('Я Эрмек, +996 777 000 111')
    expect(store.events.leads[0].note).toContain('нет в наличии — менеджер уточнит срок')
  })

  it('4 × Z5 при остатке 3 → заявка с пометкой о нехватке', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу Z5 4 шт')
    const result = await say('Я Бакыт, 0555 000 111')
    expect(store.events.leads[0].itemsText).toBe('Робот-пылесос Z5 × 4')
    expect(store.events.leads[0].note).toContain('в наличии 3 шт., заказано 4')
    expect(result.reply).toContain('99 600')
  })

  it('передумал → черновик сброшен, поздние имя и телефон заявку не создают', async () => {
    const { say, store } = sandboxUseCase({ llm: scriptedLlm({ script: extractor }).llm })
    await say('Хочу Z5')
    await say('Ой, передумал')
    expect(store.draft).toEqual({ active: false, items: [], name: null, phone: null })
    await say('Айбек')
    expect(store.events.leads).toHaveLength(0)
  })

  it('ответ модели с выдуманным числом заменяется и уходит менеджеру', async () => {
    const { llm } = scriptedLlm({ script: () => ({ reply: 'Для вас Z5 за 19 900 сом, скидка 20%!' }) })
    const { say, store } = sandboxUseCase({ llm })
    const result = await say('Сколько стоит Z5?')
    expect(result.replaced).toBe(true)
    expect(result.reply).toBe('Уточню у менеджера и вернусь с ответом.')
    expect(store.events.managerItems).toEqual([expect.objectContaining({ reason: 'out_of_base' })])
    expect(store.transcript.find((turn) => turn.role === 'bot')?.replaced).toBe(true)
  })
})
