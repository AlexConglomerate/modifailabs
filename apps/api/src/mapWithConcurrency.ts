/**
 * Выполняет задачу по каждому элементу, держа в полёте не больше limit штук (как в Bany),
 * и возвращает результаты в порядке исходного массива. Ошибки ловить внутри task.
 */
export async function mapWithConcurrency<Item, Result>({ items, limit, task }: {
  items: Item[]
  limit: number
  task: (args: { item: Item; index: number }) => Promise<Result>
}): Promise<Result[]> {
  const results = new Array<Result>(items.length)
  let next = 0
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await task({ item: items[index], index })
    }
  })
  await Promise.all(workers)
  return results
}
