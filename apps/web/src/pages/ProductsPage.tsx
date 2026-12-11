import { useQuery } from '@tanstack/react-query'
import { formatPriceKgs } from '@app/keys'
import { orpc } from '../orpc'
import { Card, PageTitle } from '../ui'

export function ProductsPage() {
  const { data: shop } = useQuery(orpc.shopKnowledge.queryOptions())
  const kgs = (value: number) => `${formatPriceKgs({ value })} ${shop?.currency ?? ''}`

  return (
    <>
      <PageTitle
        title="Товары"
        text="Всё, что бот знает о магазине: база знаний из задания, файл knowledge/shop.json. Других фактов у бота нет — на остальное он отвечает «уточню у менеджера»."
      />

      {shop && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[13px] text-slate-500">
                  {['Товар', 'Цена', 'Наличие'].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shop.products.map((product) => (
                  <tr key={product.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3.5 font-semibold">{product.name}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">{kgs(product.priceKgs)}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {product.stock > 0
                        ? `${product.stock} шт.`
                        : <span className="font-medium text-amber-700">нет в наличии</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card className="flex flex-col gap-2 px-5 py-[18px] text-[15px]">
            <div>
              <span className="text-slate-500">Доставка по городу {shop.delivery.city}:</span>{' '}
              {kgs(shop.delivery.priceKgs)}, бесплатно от {kgs(shop.delivery.freeFromKgs)}
            </div>
            <div>
              <span className="text-slate-500">Гарантия:</span> {shop.warranty.months} месяцев на всю технику
            </div>
            <div>
              <span className="text-slate-500">Скидки:</span> {shop.discounts}
            </div>
          </Card>
        </>
      )}

      <Card className="border-dashed px-5 py-[18px]">
        <div className="mb-1.5 text-[17px] font-semibold">Заявка не резервирует товар</div>
        <p className="m-0 text-[15px] leading-normal text-slate-600">
          Остаток берётся из базы, и заявка его не уменьшает: можно оформить 3 Z5, а потом ещё 3. Это осознанное
          ограничение — в задании резерва не было. Заявка здесь — просьба связаться, а не покупка: наличие подтверждает
          менеджер. Чтобы резервировать честно, нужны статусы заявок (новая, выполнена, отменена), снятие резерва и защита
          от ложных заявок — бот публичный, и без неё любой мог бы «выкупить» весь остаток.
        </p>
      </Card>
    </>
  )
}
