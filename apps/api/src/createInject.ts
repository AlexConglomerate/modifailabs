import type { ServiceKey } from './container'

// Выделено в отдельный файл, чтобы не было циклических зависимостей (как в Bany).
export const createInject = <const T extends readonly ServiceKey[]>(keys: T) => keys
