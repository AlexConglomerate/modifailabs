// Нормализация телефона клиента (проверяет код, а не модель).
//   +996XXXXXXXXX, 996XXXXXXXXX, 0XXXXXXXXX → «+996 XXX XX-XX-XX»
//   другой международный «+» с 10–15 цифрами → как есть
//   всё остальное → null (бот просит телефон ещё раз)
export const normalizePhone = ({ raw }: { raw: string }): string | null => {
  const trimmed = raw.trim()
  if (!/^[+\d\s\-().]+$/.test(trimmed)) return null
  const digits = trimmed.replace(/\D/g, '')
  const hasPlus = trimmed.startsWith('+')

  let local: string | null = null
  if (digits.length === 12 && digits.startsWith('996')) local = digits.slice(3)
  else if (!hasPlus && digits.length === 10 && digits.startsWith('0')) local = digits.slice(1)

  if (local) return `+996 ${local.slice(0, 3)} ${local.slice(3, 5)}-${local.slice(5, 7)}-${local.slice(7, 9)}`
  if (hasPlus && digits.length >= 10 && digits.length <= 15 && !digits.startsWith('996')) return `+${digits}`
  return null
}

/** Цифры телефона для сравнения «тот же номер или нет». */
export const phoneDigits = ({ phone }: { phone: string }) => phone.replace(/\D/g, '')
