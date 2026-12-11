/**
 * Деньги: курс доллара к сому и форматирование сумм (как packages/shared/src/money.ts в Bany).
 *
 * Расходы на модели считаются в долларах (так их тарифицирует OpenAI), а показываются
 * в сомах: сайт смотрит человек из Бишкека. Курс — прикидка, а не биржевые данные.
 */
export const money = {
  usdToKgs: 87.45,
} as const

/** Стоимость в долларах: крупная — 2 знака, копеечная — 5 (иначе всё было бы «$0.00»). */
export const formatUsd = ({ value }: { value: number }): string =>
  value === 0 ? '$0' : value >= 0.01 ? `$${value.toFixed(2)}` : `$${value.toFixed(5)}`

/**
 * Стоимость в сомах с подписью: «8.7 сом». Знаков тем меньше, чем крупнее сумма.
 * `unit: false` — то же число без подписи.
 */
export const formatKgs = ({ usd, unit = true }: { usd: number; unit?: boolean }): string => {
  const value = usd * money.usdToKgs
  const text =
    value === 0 ? '0'
      : value >= 100 ? value.toFixed(0)
        : value >= 1 ? value.toFixed(1)
          : value.toFixed(2)
  return unit ? `${text} сом` : text
}

/** Цена товара в сомах с разрядами: 24900 → «24 900». */
export const formatPriceKgs = ({ value }: { value: number }): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
