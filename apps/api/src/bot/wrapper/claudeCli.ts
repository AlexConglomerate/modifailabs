import { spawn } from 'node:child_process'
import { zodResponseFormat } from 'openai/helpers/zod'
import type { z } from 'zod'

// Вызов `claude -p` для доводки промпта по подписке (только CLI проверок, на сайте нет):
// без инструментов, без MCP и настроек, свой системный промпт, ответ — JSON по схеме.
// Стоимость по подписке пишется 0.
export const claudeCliJson = async <T extends z.ZodTypeAny>({ model, system, prompt, schema, name, timeoutMs = 180_000 }: {
  model: string
  system: string
  prompt: string
  schema: T
  name: string
  timeoutMs?: number
}): Promise<{ output: z.infer<T>; inputTokens: number; outputTokens: number }> => {
  const jsonSchema = zodResponseFormat(schema, name).json_schema.schema
  const args = [
    '-p', prompt,
    '--model', model,
    '--system-prompt', system,
    '--tools', '',
    '--json-schema', JSON.stringify(jsonSchema),
    '--output-format', 'json',
    '--no-session-persistence',
    '--strict-mcp-config',
    '--setting-sources', '',
    '--disable-slash-commands',
  ]
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn('claude', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('claude CLI timeout')) }, timeoutMs)
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else reject(new Error(`claude CLI exited ${code}: ${err.slice(0, 500) || out.slice(0, 500)}`))
    })
  })
  const result = JSON.parse(stdout) as {
    is_error?: boolean
    result?: string
    structured_output?: unknown
    usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number }
  }
  if (result.is_error) throw new Error(`claude CLI error: ${result.result}`)
  const raw = result.structured_output ?? JSON.parse(result.result ?? 'null')
  const usage = result.usage ?? {}
  return {
    output: schema.parse(raw),
    inputTokens: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
    outputTokens: usage.output_tokens ?? 0,
  }
}
