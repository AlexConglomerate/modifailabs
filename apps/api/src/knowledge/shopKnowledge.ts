import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { paths } from '../paths'

// База знаний магазина — файл knowledge/shop.json, не код. Поменять базу = поменять файл:
// из него собираются промпт бота, проверка чисел и расчёт суммы заявки.
export const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  aliases: z.array(z.string()),
  priceKgs: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
})

export const shopKnowledgeSchema = z.object({
  shopName: z.string(),
  currency: z.string(),
  products: z.array(productSchema).min(1),
  delivery: z.object({
    city: z.string(),
    priceKgs: z.number().int().nonnegative(),
    freeFromKgs: z.number().int().nonnegative(),
  }),
  warranty: z.object({ months: z.number().int().positive() }),
  discounts: z.string(),
})

export type Product = z.infer<typeof productSchema>
export type ShopKnowledge = z.infer<typeof shopKnowledgeSchema>

export const loadShopKnowledge = ({ path = paths.knowledge }: { path?: string } = {}): ShopKnowledge =>
  shopKnowledgeSchema.parse(JSON.parse(readFileSync(path, 'utf8')))

let cached: ShopKnowledge | null = null

/** База читается один раз на процесс: после правки файла сервис перезапускается. */
export const shopKnowledge = (): ShopKnowledge => (cached ??= loadShopKnowledge())

export const findProduct = ({ knowledge, productId }: { knowledge: ShopKnowledge; productId: string }) =>
  knowledge.products.find((product) => product.id === productId) ?? null
