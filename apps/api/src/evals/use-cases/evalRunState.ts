// Одновременно идёт один прогон с сайта: второй запуск получает отказ «Прогон уже идёт».
// Состояние на процесс (сервис один); после перезапуска зависшие прогоны помечаются failed.
let locked = false
let activeRunId: string | null = null

export const evalRunState = {
  /** id идущего прогона (для «кейсы загораются по одному» на странице). */
  active: () => activeRunId,
  isLocked: () => locked,
  tryAcquire: () => {
    if (locked) return false
    locked = true
    return true
  },
  attach: ({ runId }: { runId: string }) => {
    activeRunId = runId
  },
  release: () => {
    locked = false
    activeRunId = null
  },
}
