// Минимальный структурный лог в stdout (на Render его видно в Logs).
type Fields = Record<string, unknown>

const write = ({ level, fields, message }: { level: string; fields: Fields; message: string }) => {
  const line = JSON.stringify({ level, time: new Date().toISOString(), msg: message, ...fields }, (_key, value) =>
    value instanceof Error ? { message: value.message, stack: value.stack } : value,
  )
  if (level === 'error') console.error(line)
  else if (process.env.VITEST !== 'true') console.log(line)
}

export const logger = {
  info: (fields: Fields, message: string) => write({ level: 'info', fields, message }),
  warn: (fields: Fields, message: string) => write({ level: 'warn', fields, message }),
  error: (fields: Fields, message: string) => write({ level: 'error', fields, message }),
}
