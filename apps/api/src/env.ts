// Секреты и окружение — только отсюда, с проверкой Zod (как validate.env.ts в Bany).
// В @app/keys секретов нет: его видит и браузер.
import { config } from 'dotenv'
import { z } from 'zod'
import { repoRoot } from './paths'

config({ path: `${repoRoot}/.env`, quiet: true })

const optional = z.string().optional().transform((value) => value || undefined)

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(3011),
  TOKEN_BOT: z.string().min(1),
  // Токен отдельного тестового бота для локального long polling. Без него бот локально выключен:
  // long polling с прод-токеном снял бы вебхук прода.
  TOKEN_BOT_DEV: optional,
  TOKEN_OPEN_AI: z.string().min(1),
  // Пусто → локальный Postgres из docker-compose.
  DATABASE_URL: z.string().optional().transform((value) => value || 'postgres://shop:shop@localhost:5433/shop'),
  // Проверка, что вебхук зовёт именно Telegram (заголовок X-Telegram-Bot-Api-Secret-Token).
  TELEGRAM_WEBHOOK_SECRET: optional,
  // Публичный адрес сервиса на Render (встроенная переменная Render).
  RENDER_EXTERNAL_URL: optional,
})

export type Env = z.infer<typeof envSchema>

const parseEnv = (): Env => {
  const result = envSchema.safeParse(process.env)
  if (!result.success) {
    console.error('\n❌ Невалидные переменные окружения:')
    for (const issue of result.error.issues) {
      const name = issue.path.join('.')
      console.error(`  • ${name}: ${process.env[name] === undefined ? 'переменная не задана' : issue.message}`)
    }
    process.exit(1)
  }
  const env = result.data
  if (env.RENDER_EXTERNAL_URL && !env.TELEGRAM_WEBHOOK_SECRET) {
    console.error('\n❌ На Render нужен TELEGRAM_WEBHOOK_SECRET — без него вебхук принимал бы кого угодно.')
    process.exit(1)
  }
  return env
}

export const env: Env = parseEnv()
export const isProd = Boolean(env.RENDER_EXTERNAL_URL)
