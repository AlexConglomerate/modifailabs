import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { paths } from './paths'

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

// Статика собранного web (apps/web/dist) с фолбэком на index.html для маршрутов SPA.
export const serveStatic = async ({ req, res }: { req: IncomingMessage; res: ServerResponse }) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const safe = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
  let file = join(paths.webDist, safe)
  const isFile = await stat(file).then((info) => info.isFile()).catch(() => false)
  if (!isFile) file = join(paths.webDist, 'index.html')
  try {
    const body = await readFile(file)
    const ext = extname(file)
    res.writeHead(200, {
      'content-type': types[ext] ?? 'application/octet-stream',
      'cache-control': safe.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    res.end(body)
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('Сайт не собран: выполните pnpm build')
  }
}
