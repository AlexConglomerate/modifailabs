// «Сегодня» для дневных лимитов — по Бишкеку (UTC+6, без перехода на летнее время).
const BISHKEK_OFFSET_MS = 6 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export const startOfTodayBishkek = ({ now = new Date() }: { now?: Date } = {}) => {
  const local = now.getTime() + BISHKEK_OFFSET_MS
  return new Date(local - (local % DAY_MS) - BISHKEK_OFFSET_MS)
}
